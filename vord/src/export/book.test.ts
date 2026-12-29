import { expect, test } from 'vitest'
import { chapterBlocks } from './book'

const heading = (text: string) => ({ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text }] })
const paragraph = { type: 'paragraph' }

test('a page has one chapter per level-1 heading, without repeating its title', () => {
  const blocks = chapterBlocks('Notes', { content: [heading('Notes'), heading('One'), paragraph] })
  expect(blocks.map((b) => b.chapter)).toEqual([true, false])
})

test('a book has one chapter per page', () => {
  const blocks = chapterBlocks('Book', { content: [] }, [
    { title: 'A', content: { content: [heading('A'), heading('Inside'), paragraph] } },
    { title: 'B', content: { content: [paragraph] } },
  ])
  expect(blocks.filter((b) => b.chapter)).toHaveLength(2)
})
