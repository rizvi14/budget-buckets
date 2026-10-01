import Papa from 'papaparse'

// Reads an uploaded CSV or spreadsheet into [{ name, rows: string[][] }], one entry per sheet.
export async function readTabularFile(file) {
  const name = file.name.toLowerCase()
  if (name.endsWith('.csv') || name.endsWith('.txt') || file.type === 'text/csv') {
    return [{ name: file.name, rows: parseCsvText(await file.text()) }]
  }
  if (/\.(xlsx|xlsm|xls)$/.test(name)) {
    // Loaded on demand: SheetJS is most of the bundle and CSV users never need it.
    const XLSX = await import('xlsx')
    const workbook = XLSX.read(await file.arrayBuffer())
    return workbook.SheetNames.map(sheetName => ({
      name: sheetName,
      // raw: false gives the cell text as displayed, so dates and currency read like a CSV would.
      rows: cleanRows(XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, raw: false, defval: '' })),
    }))
  }
  throw new Error(`Can't read "${file.name}". Use a CSV or XLSX file.`)
}

export function parseCsvText(text) {
  const { data } = Papa.parse(text.replace(/^﻿/, ''), { skipEmptyLines: 'greedy' })
  return cleanRows(data)
}

function cleanRows(rows) {
  return rows
    .map(row => row.map(cell => (cell == null ? '' : String(cell).trim())))
    .filter(row => row.some(cell => cell !== ''))
}
