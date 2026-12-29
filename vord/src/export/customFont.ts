import { get, set } from 'idb-keyval'

const KEY = 'vord.customFont'
const read = (file: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result))
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(file)
})

/** Keeps the person's own font file on this device. Throws if it is not a font. */
export async function saveCustomFont(file: File) {
  await new FontFace('VordCustom', await file.arrayBuffer()).load()
  await set(KEY, await read(file))
  await useCustomFont()
}

/** Declares the font in a stylesheet, which is where the PDF renderer looks for it. */
export async function useCustomFont() {
  const data = await get<string>(KEY)
  if (!data) return
  let style = document.getElementById(KEY)
  if (!style) {
    style = document.head.appendChild(document.createElement('style'))
    style.id = KEY
  }
  style.textContent = `@font-face { font-family: 'VordCustom'; src: url(${data}); }`
  await document.fonts.load("16px 'VordCustom'")
}
