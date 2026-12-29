# TEP TMS — Front (tep-tms-web)

Sistema de gestión de transporte (TMS) interno de **TEP Manzanillo**. Es una app web de uso interno (no hay portal para clientes ni proveedores) para tres áreas:

- **Comercial (= ATC, Atención a Clientes):** clientes, tarifas, solicitudes de servicio y cierre.
- **Operaciones** (incluye **Transporte**): proveedores, asignación, monitoreo, POD, patio e inventario de isotanques.
- **Finanzas:** solicitudes de factura al cliente, pagos a proveedores y cobranza. El timbrado del CFDI se hace en **Intelisis**, no aquí.

El back es una API REST en .NET (repo aparte). Este repo solo consume esa API.

## Stack

- React + TypeScript + Vite (SPA, sin SSR).
- **TanStack Router** en modo router-only, con rutas por archivos (`src/routes`). No usar TanStack Start.
- **React Compiler** activo: no agregues `useMemo` / `useCallback` salvo que haga falta de verdad.
- **TanStack Query** para todo lo que venga de la API.
- **React Hook Form + Zod** para formularios y validación.
- **shadcn/ui + Tailwind** para los componentes, con el tema de TEP (ver Diseño).
- **MSAL** (`@azure/msal-react`) para iniciar sesión con la cuenta corporativa de Microsoft de TEP.
- ESLint (con `eslint-plugin-react-hooks`) + Prettier.

Comandos: `npm run dev`, `npm run build`, `npm run lint`.

## Convenciones

- **Código en inglés** (componentes, variables, tipos, archivos). **Textos de la interfaz en español** (México).
- Un componente por archivo. Componentes base en `src/components/ui`; componentes de un módulo en `src/features/<modulo>`.
- Tipos de la API en `src/api/types`; llamadas en `src/api/<recurso>.ts`; hooks de Query en `src/features/<modulo>/queries.ts`.
- Mientras un endpoint no exista, usa datos de prueba en `src/mocks/` **con el mismo tipo** que regresará la API, para que conectar sea solo cambiar el origen.
- Fechas en zona `America/Mexico_City`; dinero siempre con su moneda (MXN o USD) y 2 decimales.
- Variables de entorno con prefijo `VITE_`. Nunca pongas secretos en el front.
- No modifiques archivos que no tengan que ver con la tarea. Si algo parece mal en otra parte, avísame en lugar de cambiarlo.

## Forma de trabajo

1. Antes de escribir código, muéstrame el plan y la lista de archivos que vas a crear o tocar, y espera mi confirmación.
2. Una pantalla o una funcionalidad por tarea.
3. Al terminar, corre `npm run lint` y `npm run build` y dime si pasaron.

## Diseño (estilo D · Redondeada)

Referencia visual: `/design/png` (cómo debe verse) y `/design/html` (estructura y textos exactos). Son prototipos: replica el resultado con nuestros componentes, **no copies el HTML**.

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
- Títulos: **M PLUS Rounded 1c** (700/800). Interfaz: **Nunito** (400–900).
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

## Rutas y pantallas

| Ruta | Pantalla (diseño) |
|---|---|
| `/login` | DLogin — sin menú lateral |
| `/` | DInicio — contadores por estatus, órdenes de hoy, alertas, accesos rápidos |
| `/clientes` | DClientes — tarjetas con filtro por tipo |
| `/clientes/nuevo` | DAltaCliente — datos fiscales, crédito, facturación, documentos |
| `/clientes/$clienteId` | DClienteDetalle — expediente del cliente |
| `/ordenes/nueva` | DNuevaOrden — pasos: cliente, servicios, contenedores, paradas, confirmar |
| `/monitoreo` | DMonitoreo — tablero por estatus (semáforo) |
| `/proveedores` | DProveedores — unidades, operadores, documentos, evaluación |
| `/inventario` | DInventario — isotanques en patio, días de estancia, EIR |
| `/finanzas` | DFinanzas — por facturar / pagos a proveedores |

## Glosario del negocio

- **Orden de servicio:** lo que pide un cliente. Puede incluir varios servicios (flete, lavado, recepción de isotanque, traspaleo, desconsolidación), varios contenedores y varias paradas. Es **IMPO** (importación) o **EXPO** (exportación).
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
- Roles y permisos por área (probablemente grupos de Entra ID).
- Formato del reporte de inventario para cada cliente.
- Reportería general.

Si una tarea toca alguno de estos puntos, pregúntame antes.
