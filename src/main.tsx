import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { KeyboardShortcutsProvider } from '@/hooks/use-keyboard-shortcuts'
import { TooltipProvider } from '@/components/ui/tooltip'
import './index.css'
import App from './App.tsx'

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <KeyboardShortcutsProvider>
        <TooltipProvider delay={350} timeout={300}>
          <App />
        </TooltipProvider>
      </KeyboardShortcutsProvider>
    </QueryClientProvider>
  </StrictMode>,
)
