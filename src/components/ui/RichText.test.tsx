import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Markdown from './Markdown'
import { plainText } from './RichText'

/** What is on the page, without the line breaks between the elements. */
const drawn = (html: string) => html.replace(/>\n</g, '><')
const quick = (text: string) =>
  drawn(renderToStaticMarkup(<div className="prose-lesson">{plainText(text)}</div>))
const full = (text: string) =>
  drawn(renderToStaticMarkup(<Markdown>{text}</Markdown>)).replace(' data-renderer=""', '')

describe('Text without Markdown', () => {
  it.each([
    'What is a deadlock?',
    'R & D costs rose by 5% (from 10 to 10.5). Is 7 > 5? Use C# or C++ - your choice!',
    'First paragraph,\nwith two lines.\n\nSecond paragraph.',
    '- One point\n- Another point: with details',
    'Explain these terms:\n\n- stack\n- queue\n\nGive one example of each.',
    'ডেটা স্ট্রাকচার কী? “উদাহরণ” দাও।',
    '  Spaces around the text  ',
  ])('looks the same as with the renderer: %j', (text) => {
    expect(plainText(text)).not.toBeNull()
    expect(quick(text)).toBe(full(text))
  })

  it.each([
    'Find $x^2$.',
    'Use `malloc` here.',
    'This is *important*.',
    'a_1 and a_2',
    '# Heading',
    '1. First\n2. Second',
    '+ plus list',
    '> quote',
    'Title\n---',
    'Title\n===',
    '    indented code',
    'line one  \nline two',
    '[link](https://example.com)',
    'see www.example.com',
    'write to a@example.com',
    'a | b',
    '&copy; 2026',
    '<b>bold</b>',
    '\\(x\\)',
    '- one\n\n- two',
    '- one\ncontinued',
    '- - nested',
    '- 1. nested',
    '- ',
    '',
  ])('leaves everything else to the renderer: %j', (text) => {
    expect(plainText(text)).toBeNull()
  })
})
