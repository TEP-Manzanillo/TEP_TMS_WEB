import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isValidContainerNumber, splitContainerNumbers } from './containerNumber.ts'

test('acepta 4 letras y 7 números, sin revisar el verificador', () => {
  for (const number of ['MSCU1234566', 'MSCU7654329', 'TGHU5550007', 'CMAU4829138']) assert.equal(isValidContainerNumber(number), true, number)
})

test('rechaza formato incorrecto', () => {
  for (const number of ['MSC11234566', 'MSCU123456', 'mscu1234566', '']) assert.equal(isValidContainerNumber(number), false, number)
})

test('separa por línea, coma, punto y coma o espacio', () => {
  assert.deepEqual(splitContainerNumbers(' mscu1234566,MSCU7654329;\ntghu5550007  '), ['MSCU1234566', 'MSCU7654329', 'TGHU5550007'])
})
