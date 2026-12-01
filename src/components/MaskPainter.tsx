import { Eraser, Paintbrush, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Paint over an image to mark the area to regenerate. Strokes are drawn twice: in translucent
 * red on the visible canvas, and in white on a hidden black canvas that becomes the mask PNG.
 */
export function MaskPainter({ image, onMaskChange }: { image: string; onMaskChange: (mask: string | null) => void }) {
  const viewRef = useRef<HTMLCanvasElement>(null)
  const maskRef = useRef<HTMLCanvasElement | null>(null)
  const drawing = useRef(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const painted = useRef(false)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [brush, setBrush] = useState(6) // % of the image's short side
  const [erase, setErase] = useState(false)

  useEffect(() => {
    const img = new Image()
    img.onload = () => setSize({ w: img.naturalWidth, h: img.naturalHeight })
    img.src = image
  }, [image])

  const reset = useCallback(() => {
    if (!size || !viewRef.current) return
    viewRef.current.getContext('2d')!.clearRect(0, 0, size.w, size.h)
    const mask = document.createElement('canvas')
    mask.width = size.w
    mask.height = size.h
    const ctx = mask.getContext('2d')!
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, size.w, size.h)
    maskRef.current = mask
    painted.current = false
    onMaskChange(null)
  }, [size, onMaskChange])

  useEffect(reset, [reset])

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - rect.left) / rect.width) * size!.w, y: ((e.clientY - rect.top) / rect.height) * size!.h }
  }

  const stroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const width = (Math.min(size!.w, size!.h) * brush) / 100
    for (const [canvas, color] of [
      [viewRef.current!, 'rgba(255, 90, 60, 0.55)'],
      [maskRef.current!, '#fff'],
    ] as const) {
      const ctx = canvas.getContext('2d')!
      ctx.globalCompositeOperation = erase && canvas === viewRef.current ? 'destination-out' : 'source-over'
      ctx.strokeStyle = erase && canvas === maskRef.current ? '#000' : color
      ctx.lineWidth = width
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.stroke()
    }
  }

  const finish = () => {
    if (!drawing.current) return
    drawing.current = false
    last.current = null
    if (!erase) painted.current = true
    onMaskChange(painted.current ? maskRef.current!.toDataURL('image/png') : null)
  }

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-ink-850">
        <img src={image} alt="Image à retoucher" className="block h-auto w-full select-none" draggable={false} />
        {size && (
          <canvas
            ref={viewRef}
            width={size.w}
            height={size.h}
            className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
            aria-label="Zone de dessin du masque : peignez la zone à régénérer"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drawing.current = true
              const p = point(e)
              last.current = p
              stroke(p, p)
            }}
            onPointerMove={(e) => {
              if (!drawing.current || !last.current) return
              const p = point(e)
              stroke(last.current, p)
              last.current = p
            }}
            onPointerUp={finish}
            onPointerCancel={finish}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" onClick={() => setErase(false)} aria-pressed={!erase} className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 ${!erase ? 'bg-white/12' : 'text-muted hover:text-fg'}`}>
          <Paintbrush className="h-4 w-4" aria-hidden="true" /> Pinceau
        </button>
        <button type="button" onClick={() => setErase(true)} aria-pressed={erase} className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 ${erase ? 'bg-white/12' : 'text-muted hover:text-fg'}`}>
          <Eraser className="h-4 w-4" aria-hidden="true" /> Gomme
        </button>
        <label className="flex items-center gap-2 text-muted">
          Taille
          <input type="range" min={2} max={20} value={brush} onChange={(e) => setBrush(Number(e.target.value))} className="w-24 accent-[var(--color-accent)]" />
        </label>
        <button type="button" onClick={reset} className="ml-auto flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-muted hover:text-fg">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Effacer
        </button>
      </div>
    </div>
  )
}
