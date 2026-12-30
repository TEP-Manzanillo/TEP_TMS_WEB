/** Número de contenedor ISO 6346. La API aplica la misma regla (DataLayer/DTOs/ContainerNumber.cs). */
export function isValidContainerNumber(number: string): boolean {
  if (!/^[A-Z]{4}\d{7}$/.test(number)) return false
  const sum = [...number.slice(0, 10)].reduce((total, char, i) => total + charValue(char) * 2 ** i, 0)
  return (sum % 11) % 10 === Number(number[10])
}

/** Las letras valen desde A = 10, saltando los múltiplos de 11. */
function charValue(char: string): number {
  if (char >= '0' && char <= '9') return Number(char)
  const value = char.charCodeAt(0) - 'A'.charCodeAt(0) + 10
  return value + Math.floor((value - 1) / 10)
}

/** Separa lo pegado desde un correo o Excel: mayúsculas, sin espacios y sin vacíos. */
export const splitContainerNumbers = (text: string) => text.toUpperCase().split(/[\s,;]+/).filter(Boolean)
