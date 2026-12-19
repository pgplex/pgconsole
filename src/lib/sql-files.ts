export interface SqlFile {
  name: string
  content: string
}

export async function readSqlFiles(files: File[]): Promise<SqlFile[]> {
  const invalid = files.find(file => !/\.sql$/i.test(file.name))
  if (invalid) throw new Error(`Cannot open “${invalid.name}”. Choose .sql files only.`)
  if (files.reduce((bytes, file) => bytes + file.size, 0) > 1024 * 1024) {
    throw new Error('Choose up to 1 MiB of SQL at a time.')
  }

  const decoder = new TextDecoder('utf-8', { fatal: true })
  const drafts: SqlFile[] = []
  for (const file of files) {
    let content: string
    try {
      content = decoder.decode(await file.arrayBuffer())
    } catch {
      throw new Error(`Cannot read “${file.name}”. Choose a readable UTF-8 text file.`)
    }
    if (content.includes('\0')) {
      throw new Error(`“${file.name}” contains null characters. Choose a UTF-8 text file.`)
    }
    drafts.push({ name: file.name, content })
  }
  return drafts
}
