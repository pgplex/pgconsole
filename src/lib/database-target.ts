export interface DatabaseTarget {
  connectionId: string
  database: string
}

export function databaseKey({ connectionId, database }: DatabaseTarget) {
  return JSON.stringify([connectionId, database])
}
