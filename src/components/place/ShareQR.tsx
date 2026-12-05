import { useCallback, useEffect, useRef, useState } from 'react'

interface ShareQRProps {
  /** Nome do lugar: usado no título, no nome do arquivo e no texto de compartilhamento. */
  title: string
}

const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** Botão que gera o QR Code da página atual e permite baixar, compartilhar ou copiar o link. */
export default function ShareQR({ title }: ShareQRProps) {
  const [aberto, setAberto] = useState(false)
  const [qr, setQr] = useState<string | null>(null)
  const [erro, setErro] = useState(false)
  const [aviso, setAviso] = useState('')
  const fechar = useRef<HTMLButtonElement>(null)
  const url = typeof window !== 'undefined' ? window.location.href : ''
  const podeCompartilhar = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  const nomeArquivo = `qrcode-${slugify(title) || 'oriximina'}.png`

  // Gera o QR só quando a janela abre (a biblioteca é carregada sob demanda).
  useEffect(() => {
    if (!aberto) return
    let ativo = true
    setQr(null)
    setErro(false)
    import('qrcode')
      .then((m) => m.toDataURL(url, { width: 640, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#123d2e', light: '#ffffff' } }))
      .then((dataUrl) => ativo && setQr(dataUrl))
      .catch(() => ativo && setErro(true))
    return () => {
      ativo = false
    }
  }, [aberto, url])

  useEffect(() => {
    if (!aberto) return
    fechar.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [aberto])

  const mostrarAviso = (msg: string) => {
    setAviso(msg)
    window.setTimeout(() => setAviso(''), 2500)
  }

  const copiar = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(url)
      mostrarAviso('Link copiado!')
    } catch {
      mostrarAviso('Não foi possível copiar. Copie o endereço pelo navegador.')
    }
  }, [url])

  const compartilhar = useCallback(async () => {
    const dados: ShareData = { title, text: `Conheça ${title}, em Oriximiná!`, url }
    try {
      // Em celulares compatíveis, envia a imagem do QR junto com o link.
      if (qr) {
        const blob = await (await fetch(qr)).blob()
        const arquivo = new File([blob], nomeArquivo, { type: 'image/png' })
        if (navigator.canShare?.({ files: [arquivo] })) {
          await navigator.share({ ...dados, files: [arquivo] })
          return
        }
      }
      await navigator.share(dados)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') void copiar()
    }
  }, [qr, title, url, nomeArquivo, copiar])

  return (
    <>
      <button type="button" className="btn btn--outline-dark" onClick={() => setAberto(true)}>
        <span>📱 QR Code para compartilhar</span>
      </button>

      {aberto && (
        <div className="qr-overlay" onClick={() => setAberto(false)}>
          <div className="qr-modal" role="dialog" aria-modal="true" aria-labelledby="qr-titulo" onClick={(e) => e.stopPropagation()}>
            <button ref={fechar} type="button" className="qr-modal__close" aria-label="Fechar" onClick={() => setAberto(false)}>
              ×
            </button>
            <h2 id="qr-titulo" className="qr-modal__title">
              {title}
            </h2>
            <p className="qr-modal__hint">Aponte a câmera do celular para abrir esta página.</p>

            <div className="qr-modal__img">
              {erro ? (
                <p className="notice">Não foi possível gerar o QR Code. Use o botão de copiar link.</p>
              ) : qr ? (
                <img src={qr} alt={`QR Code com o endereço da página de ${title}`} width={256} height={256} />
              ) : (
                <p>Gerando…</p>
              )}
            </div>

            <p className="qr-modal__url">{url}</p>
            {/localhost|127\.0\.0\.1|192\.168\./.test(url) && (
              <p className="notice">Este endereço é local: o QR só funciona no seu computador. Publique o site para gerar o QR definitivo.</p>
            )}

            <div className="qr-modal__actions">
              {podeCompartilhar && (
                <button type="button" className="btn" onClick={compartilhar} disabled={!qr}>
                  <span>Compartilhar</span>
                </button>
              )}
              {qr && (
                <a className="btn" href={qr} download={nomeArquivo}>
                  <span>Baixar PNG</span>
                </a>
              )}
              <button type="button" className="btn btn--outline-dark" onClick={copiar}>
                <span>Copiar link</span>
              </button>
            </div>
            <p className="qr-modal__status" role="status" aria-live="polite">
              {aviso}
            </p>
          </div>
        </div>
      )}
    </>
  )
}