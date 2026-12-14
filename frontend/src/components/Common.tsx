import type { FormEvent, ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'

export function ErrorMessage({ message }: { message: string }) {
  return message ? <p className="error" role="alert">{message}</p> : null
}

export function Panel({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  return <section className="panel" aria-label={title}>
    <div className="panel-head">
      <button className="icon-button" type="button" onClick={close} aria-label="Назад к управлению коллекцией"><ArrowLeft /></button>
      <h3>{title}</h3>
    </div>
    {children}
  </section>
}

export function formData(event: FormEvent<HTMLFormElement>) {
  event.preventDefault()
  return new FormData(event.currentTarget)
}

export function text(data: FormData, key: string) {
  return String(data.get(key) ?? '')
}
