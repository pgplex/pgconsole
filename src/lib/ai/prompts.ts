import correction from '../../../server/ai/prompts/syntax-correction.v1.md?raw'
import { parsePrompt } from './prompt-template'

export const SYNTAX_CORRECTION = parsePrompt(correction)
