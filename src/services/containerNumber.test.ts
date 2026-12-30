import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isValidContainerNumber, splitContainerNumbers } from './containerNumber.ts'

test('acepta números con dígito verificador correcto', () => {
  for (const number of ['MSCU1234566', 'MSCU7654329', 'TGHU5550007']) assert.equal(isValidContainerNumber(number), true, number)
})

test('rechaza dígito verificador o formato incorrectos', () => {
  for (const number of ['CMAU4829138', 'MSCU123456', 'mscu1234566', '']) assert.equal(isValidContainerNumber(number), false, number)
})

test('separa por línea, coma, punto y coma o espacio', () => {
  assert.deepEqual(splitContainerNumbers(' mscu1234566,MSCU7654329;\ntghu5550007  '), ['MSCU1234566', 'MSCU7654329', 'TGHU5550007'])
})
