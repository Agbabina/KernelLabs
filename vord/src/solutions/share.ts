export const shareMessage = (title: string) => `Here is my maths solution from Vord: ${title || 'Untitled solution'}`

/** wa.me can only carry text, never a file. */
export const whatsappLink = (title: string) => `https://wa.me/?text=${encodeURIComponent(shareMessage(title))}`

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export const canShareFile = (file: File) =>
  typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true

/** Opens the system share sheet. Returns false when this device cannot share files. */
export async function sharePdf(file: File, title: string): Promise<boolean> {
  if (!canShareFile(file)) return false
  try {
    await navigator.share({ files: [file], title: title || 'Vord solution', text: shareMessage(title) })
    return true
  } catch (error) {
    // Closing the share sheet is not a failure.
    return error instanceof DOMException && error.name === 'AbortError'
  }
}
