# CLAUDE.md

Front de **TEP TMS**, el sistema de gestión de transporte (TMS) interno de **TEP Manzanillo**. Es una app web de uso interno (no hay portal para clientes ni proveedores) para tres áreas:

- **Comercial (= ATC, Atención a Clientes):** clientes, tarifas, solicitudes de servicio y cierre.
- **Operaciones** (incluye **Transporte**): proveedores, asignación, monitoreo, POD, patio e inventario de isotanques.
- **Finanzas:** solicitudes de factura al cliente, pagos a proveedores y cobranza. El timbrado del CFDI se hace en **Intelisis**, no aquí.

Consume la API `TMS_API` (repo hermano en `../TMS_API`, .NET). Este repo solo es el front.

## Forma de trabajo

1. Antes de escribir código, muestra el plan y la lista de archivos que vas a crear o tocar, y espera confirmación.
2. Una pantalla o una funcionalidad por tarea.
3. Al terminar, corre `npm run lint` y `npm run build` e informa si pasaron.
4. No modifiques archivos que no tengan que ver con la tarea. Si algo parece mal en otra parte, avisa en lugar de cambiarlo.
5. Si una tarea toca algo de "Pendientes de definir" (al final), pregunta antes; no inventes reglas.

## Stack

- React 19 + TypeScript (~6.0) + Vite 8 (SPA, sin SSR), con React Compiler (`babel-plugin-react-compiler` vía `@rolldown/plugin-babel`): no agregues `useMemo` / `useCallback` salvo necesidad real.
- Tailwind CSS 4 (plugin `@tailwindcss/vite`) y CSS Modules (`src/styles/*.module.css`).
- `react-router-dom` 7 para rutas (declaradas a mano en `src/App.tsx`).
- Datos de la API con `fetch` mediante el hook `useApi` (`src/services/api.ts`); formularios y validación propios (`src/catalogs/logic.ts`).
- Autenticación con Microsoft Entra ID: `@azure/msal-browser` + `@azure/msal-react`.
- ESLint (con `eslint-plugin-react-hooks`).

## Comandos

- `npm run dev` — servidor de desarrollo en `http://localhost:5173` (abre el navegador; permite el host de ngrok configurado en `vite.config.ts`).
- `npm run build` — `tsc -b && vite build`. Úsalo para validar tipos.
- `npm run lint` — ESLint (flat config en `eslint.config.js`).
- `npm run preview` — sirve el build.

- `npm test` — pruebas de funciones puras (`src/**/*.test.ts`) con `node --test`.

## Estructura

- `src/main.tsx` — monta `AuthProvider` > `App`.
- `src/App.tsx` — rutas: `/login` (`PublicRoute`); `/dashboard`, `/catalogos/:catalogKey`, `/comercial/solicitudes` (lista, `/nueva` y `/:id`), `/operaciones/solicitudes` (y `/:id`), `/perfil` y `/configuracion` (`ProtectedRoute` + `RequireRole` + `AppLayout`); cualquier otra ruta redirige a `/dashboard`.
- `src/auth/msalConfig.ts` — configuración MSAL, `loginRequest`, `apiRequest` (scope `access_as_user` de la API) y `apiBaseUrl`.
- `src/auth/authProvider.tsx` — inicializa `PublicClientApplication` y `handleRedirectPromise` antes de renderizar.
- `src/auth/roles.ts` y `RequireRole.tsx` — roles de Entra ID (claim `roles`): `Comercial`, `Operaciones`, `Finanzas` (uno por persona) y `Admin` (ve todo). Las tarifas las aprueba solo `JEFE_COMERCIAL` (ni `Admin`); ese rol además tiene todo el acceso de `Comercial`. `canOpen` decide menú, rutas y accesos directos; la API aplica las mismas reglas (`TMS_API/Authorization/AppRoles.cs`). Sin rol se muestra "Acceso restringido".
- `src/pages/` — una pantalla por archivo (`Login`, `Dashboard`, `Profile`, `Settings`, `Catalog`, `Requests`).
- Inicio (`pages/Dashboard.tsx`, `components/home/`, `services/home.ts`): uno por área (Comercial, Operaciones, Finanzas) y uno general para Admin, que puede ver los demás. Se arma con los endpoints que cada rol ya puede leer; avisa tarifas por vencer a 30 días.
- Solicitudes: Comercial captura encabezado (operación, cita, domicilio, booking/BL/pedimento), **contenedores** (o carga suelta) y **servicios** (flete, servicio comercial o paquete) con los contenedores a los que aplican (`pages/RequestEditor.tsx`, `components/requests/`, `services/serviceLines.ts`). El precio **no se captura**: la API copia la tarifa a la línea (`POST /solicitudes/precios` lo muestra antes de guardar) y conserva el precio pactado. Un borrador admite servicios "Sin tarifa", pero no se envía (regla en `RequestPricing.HasUsableTariff`). No hay aprobación de margen por solicitud (se aprueban las tarifas). Totales y presupuesto **por moneda**. Estados: Borrador → Enviada → Buscando proveedor. Operaciones usa `pages/Requests.tsx` sobre `/solicitudes/operaciones`, que **nunca** devuelve precio de venta ni margen. `pages/RequestWorkspace.tsx`: cotizaciones por proveedor y moneda contra el presupuesto, adjudicación a **un solo proveedor** (sobre presupuesto exige motivo) y **varios viajes**; una solicitud admite **un solo flete** y varios servicios comerciales; no hay catálogo de operadores (el nombre se escribe en el viaje y su licencia e INE se adjuntan a la solicitud); cada viaje lleva 1 o 2 planas (cada una: un contenedor de 40' o dos de 20') y cubre tramos (contenedor + flete). Entregada cuando todos los tramos terminaron. Catálogos nuevos: `domicilios-clientes`, `tipos-carga`. Faltan cierre/facturación y alertas.
- Tarifas (`/tarifas`): `pages/Tariffs.tsx` (lista, filtros y pestaña "Por aprobar"), `TariffDetail.tsx` (historial, aprobar/rechazar) y `TariffEditor.tsx` (alta, edición de pendientes o rechazadas y nueva versión); tipos en `services/tariffs.ts`. Costo y precio de venta los calcula la API (`POST /tarifas/calcular`), nunca el front. Desde un servicio "Sin tarifa" se abre el alta prellenada.
- Documentos, cargos y servicios agregados de una solicitud (`components/requests/`, `services/requestExtras.ts`): endpoints `/solicitudes/{id}/documentos|cargos|servicios|finalizar|historial`. Para cerrar es obligatorio el POD; lo demás es opcional. Los documentos PDF e imagen tienen vista previa (`DocumentPreview`). Una solicitud sin flete se finaliza desde Proveedor asignado. Operaciones finaliza (→ Cerrada) y captura cargos; Comercial adjunta documentos y agrega servicios. Un flete agregado a una orden Entregada la regresa a En tránsito (con confirmación y registro en el historial). Pendiente: bloquearlo cuando exista una solicitud de factura activa. Los archivos se guardan temporalmente en `%LOCALAPPDATA%\TEP-TMS\files`; irán a Azure Blob.
- `src/catalogs/` — catálogos dirigidos por configuración: `definitions.ts` (13 catálogos en el menú: campos, columnas, filtros, reglas y `group` = área del menú: Finanzas, Operaciones, Comercial o Configuración), `logic.ts` (formato, validación, búsqueda/filtros/orden), `useCatalogData.ts` y `types.ts`. `documents` en una definición habilita el botón de documentación (proveedores y unidades; **no se registra vigencia**, la revisa quien ve el archivo): lista los documentos de `/documentos-proveedores` (que ya no es un catálogo del menú), sube archivos con `POST /{proveedores|unidades}/{id}/documentos` (multipart) y descarga cada archivo con token desde `GET /documentos-proveedores/{id}/archivo`. Un catálogo con `nested` no tiene opción de menú: las unidades se administran en `/catalogos/proveedores/:id` (`pages/CatalogDetail.tsx`, botón "Unidades"); los domicilios (`inModal`) son una sección del modal de editar y ver detalles del cliente (`components/catalog/NestedSection.tsx`). Para agregar un catálogo basta una entrada en `definitions.ts`; la ruta de la API es `/{key}`.
- `src/components/` — `AppLayout` (menú lateral + `Outlet`), `GlobalAlertBanner`, `Modal` (`<dialog>` nativo), `catalog/CatalogForm`, `Avatar`, `Icon` y `ui.ts` (clases compartidas de botones, campos y tarjetas).
- `src/services/` — `api` (`useApi`: token MSAL + errores de la API), `localStore` (único acceso a localStorage), `profileImage` y `globalAlert`. Hoy persisten en el navegador; cuando la API los ofrezca, reemplazar aquí.
- `src/styles/` — CSS Modules (solo Login). El resto usa Tailwind con los tokens de `@theme` en `src/App.css` (`bg-primary`, `rounded-card`, `animate-rise`, etc.).
- `design/html/` (raíz del repo, fuera de `src`) — prototipos de diseño, no es código de la app.

## Autenticación y API

- Flujo MSAL: el login usa `redirectUri` = `/login`; el token de API se obtiene con `acquireTokenSilent` y `apiRequest`, con fallback a interacción ante `InteractionRequiredAuthError` (ver `Dashboard.tsx`).
- Cache de sesión en `sessionStorage`.
- `apiBaseUrl` (en `msalConfig.ts`) es `/api` en desarrollo (proxy de Vite a `http://localhost:5006`) y la URL fija de la API de Azure en el build. Si se agregan más entornos, moverlo a variables `import.meta.env.VITE_*`.
- Google Maps: el front **no** llama a Google; usa `/mapas` de la API (`src/services/places.ts`), que guarda la llave (`GoogleMaps:ApiKey`, user secrets en local, `GoogleMaps__ApiKey` en servidor). Busca con Places API (New) en el catálogo de lugares y, en servicios de transporte, calcula los km con Routes API (ruta de auto, un sentido; editable). No restringir la llave por HTTP referrer; sí por API (y por IP del servidor). Los mapas (`components/maps/`: elegir el punto exacto de una ubicación y vista previa de la ruta) usan Maps JavaScript API con **otra** llave, de navegador (`VITE_GOOGLE_MAPS_BROWSER_KEY` en `.env.local`), restringida por dominio y solo a esa API.
- Las llamadas a la API deben enviar `Authorization: Bearer <access token>` obtenido con `apiRequest`.

## Convenciones

- **Código en inglés** (componentes, variables, tipos, archivos); **comentarios, mensajes de UI y textos al usuario en español** (México). Hay restos en español como `perfil` en el código existente; no los renombres sin pedirlo.
- Un componente por archivo. Páginas con `export default` en `pages/`.
- Mientras un endpoint no exista, usa datos de prueba en `src/mocks/` **con el mismo tipo** que regresará la API, para que conectar sea solo cambiar el origen.
- Fechas en zona `America/Mexico_City`; dinero siempre con su moneda (MXN o USD) y 2 decimales.
- Variables de entorno con prefijo `VITE_`. Nunca pongas secretos en el front (los IDs de cliente/tenant en `msalConfig.ts` son identificadores públicos de la app, no secretos).
- Rutas protegidas se envuelven con `ProtectedRoute`; las de solo invitados con `PublicRoute` (ambos en `App.tsx`).
- No registrar PII en logs (MSAL ya tiene `piiLoggingEnabled: false`).

## Diseño (estilo D · Redondeada)

Referencia visual: `design/html/` (Módulo de Clientes, opción D; estructura y textos). Las capturas (`design/png`) aún no están en el repo. Son prototipos: replica el resultado con nuestros componentes, **no copies el HTML**. Los tokens ya están en `src/App.css` (`@theme`).

### Colores

| Token | Valor | Uso |
|---|---|---|
| primary | `#005264` | Navegación activa, botones principales |
| primary-dark | `#003a47` | Hover del primary |
| ink | `#10262d` | Texto principal, botones oscuros |
| accent | `#F07D00` | Naranja TEP: solo la acción principal de la pantalla y alertas |
| bg | `#EAF0F2` | Fondo de la app |
| surface | `#FFFFFF` | Tarjetas |
| surface-2 | `#F5F8F9` | Bloques dentro de tarjetas |
| border | `#DBE4E7` | Bordes de inputs |
| muted | `#5A7078` | Texto secundario |
| tint-blue / tint-orange / tint-purple | `#E3F1F4` / `#FFF3E6` / `#ECE9F6` | Fondos de etiquetas y avatares |

Semáforo de servicios (lo usa Operaciones):

| Estado | Color | Fondo | Texto |
|---|---|---|---|
| En proceso | `#D64533` | `#FDE4E1` | `#9A2A1D` |
| En retorno | `#E0A800` | `#FFF3CF` | `#7A5600` |
| Entregado | `#2F9E5B` | `#DCF3E4` | `#1D6B3A` |
| Sin asignar | `#9FB0B5` | `#EEF2F4` | `#3C545C` |

### Forma y tipografía

- Botones, inputs, selects, chips y tabs: `rounded-full`, mínimo **44 px** de alto.
- Tarjetas: radio **28 px**. Bloques internos: 20–24 px. Avatares, íconos de acción y pasos: círculos.
- Títulos e interfaz: **Nunito** (400–900). M PLUS Rounded 1c se quitó porque los títulos grandes se veían pixelados en Windows.
- Sin degradados, sin sombras pesadas, sin emojis. Íconos de trazo redondeado (`stroke-linecap: round`).

### Movimiento

- Entrada de bloques: fade + `translateY(14px)`, 0.55 s, escalonado unos 50 ms.
- Hover en botones y tarjetas: `translateY(-1px)`.
- Indicador "En vivo" de Monitoreo: pulso.
- Todo se desactiva con `prefers-reduced-motion: reduce`.

### Accesibilidad

- Botones y links reales (`<button>`, `<a>`), nunca `onClick` en un `div`.
- `aria-label` en botones que solo tienen ícono.
- Contraste mínimo 4.5:1 en texto.

## Pantallas del diseño

Mapa de pantallas del prototipo. **Aún no están implementadas con estas rutas**: hoy los clientes, proveedores y demás se administran desde los catálogos genéricos (`/catalogos/...`). Estas son las rutas objetivo.

| Ruta | Pantalla (diseño) |
|---|---|
| `/login` | DLogin — sin menú lateral (implementada) |
| `/` | DInicio — contadores por estatus, órdenes de hoy, alertas, accesos rápidos |
| `/clientes` | DClientes — tarjetas con filtro por tipo |
| `/clientes/nuevo` | DAltaCliente — datos fiscales, crédito, facturación, documentos |
| `/clientes/:clienteId` | DClienteDetalle — expediente del cliente |
| `/ordenes/nueva` | DNuevaOrden — pasos: cliente, servicios, contenedores, paradas, confirmar |
| `/monitoreo` | DMonitoreo — tablero por estatus (semáforo) |
| `/proveedores` | DProveedores — unidades, operadores, documentos, evaluación |
| `/inventario` | DInventario — isotanques en patio, días de estancia, EIR |
| `/finanzas` | DFinanzas — por facturar / pagos a proveedores |

## Glosario del negocio

- **Orden de servicio:** lo que pide un cliente. Puede incluir varios servicios (flete, lavado, recepción de isotanque, traspaleo, desconsolidación), varios contenedores y varias paradas. Es **IMPO** (importación) o **EXPO** (exportación). *Nota:* la "solicitud" implementada hoy ya admite varios servicios y contenedores; cada flete es un tramo (origen–destino) y no hay paradas aparte.
- **Estatus de la orden:** iniciado, en proceso, finalizado (más cancelada). El semáforo visual: rojo en proceso, amarillo en retorno, verde entregado.
- **Tarifa de cliente:** precio pactado con un cliente para un servicio, con vigencia y moneda. `precio = costo × (1 + margen/100)`.
- **Margen M1:** margen mínimo, 15 % por defecto y configurable. Una tarifa por debajo queda **pendiente de aprobación** (la aprueba Jeaninne).
- **Cargo adicional:** estadía, reexpedición, cambio de domicilio. Lo autoriza Jeaninne; si fue error de TEP no se cobra.
- **Cuenta espejo:** acceso al GPS de la unidad que da el transportista.
- **POD:** evidencia de entrega.
- **EIR:** documento de entrada/salida de un contenedor al patio.
- **Isotanque:** contenedor cisterna. TEP lleva su propio inventario (entradas, salidas, días de estancia).
- **Factura al cliente:** el TMS genera la *solicitud* y guarda el **folio fiscal** que regresa Intelisis. Lleva método **PUE** o **PPD**, IVA y **retención del 4 %**; los fletes foráneos llevan **Carta Porte**. A veces se factura antes de hacer el servicio.
- **Pago a proveedor:** requiere aprobación operativa (Jeaninne o Luis) y **las dos** aprobaciones de los jefes de Finanzas.
- **Documentos de alta del cliente:** constancia de situación fiscal, opinión de cumplimiento, comprobante de domicilio, carátula bancaria, acta constitutiva y ID del representante legal.
- **Tipos de cliente:** Forwarder, Agencia aduanal, Importador.

## Pendientes de definir (no inventes reglas para esto)

- Cómo influye el peso en la tarifa (rangos, por tonelada o peso máximo).
- Contenido y flujo del POD.
- Roles de jefes (admin comercial, admin operaciones, admin finanzas): qué información extra ven.
- Formato del reporte de inventario para cada cliente.
- Reportería general.
- Dónde se guardan los archivos de documentos: hoy en una carpeta local de la API; irán a Azure Blob Storage.

Si una tarea toca alguno de estos puntos, pregunta antes.
