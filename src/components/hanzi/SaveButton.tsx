import { SaveMenu } from '@/components/saved/Collections'

/** Round bookmark beside the speak button: opens the menu that saves the word to collections. */
export function SaveButton(props: { wordId: string; hanzi: string; size?: 'sm' | 'md'; className?: string }) {
  return <SaveMenu {...props} />
}
