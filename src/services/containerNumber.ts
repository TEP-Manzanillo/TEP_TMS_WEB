/** Número de contenedor: 4 letras y 7 dígitos. La API aplica la misma regla (DataLayer/DTOs/ContainerNumber.cs). */
export const isValidContainerNumber = (number: string) => /^[A-Z]{4}\d{7}$/.test(number)

/** Separa lo pegado desde un correo o Excel: mayúsculas, sin espacios y sin vacíos. */
export const splitContainerNumbers = (text: string) => text.toUpperCase().split(/[\s,;]+/).filter(Boolean)
