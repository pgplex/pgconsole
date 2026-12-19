import { createContext } from 'react'

type OpenTableDialog = (schema: string, table: string, trigger: HTMLElement) => void

export const TableActionsContext = createContext<{
  openImport?: OpenTableDialog
  openExport?: OpenTableDialog
}>({})
