'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import styles from './NewProduct.module.css'

export default function NewProductPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const fileRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    imageUrl: '',
  })

  async function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setPreview(URL.createObjectURL(file))

    setUploading(true)
    const fd = new FormData()
    fd.append('file', file)

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      setFormData((prev) => ({ ...prev, imageUrl: data.url }))
    } catch (err: any) {
      setError(err.message)
      setPreview(null)
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setFieldErrors({})

    const price = parseFloat(formData.price)
    if (isNaN(price) || price <= 0) {
      setFieldErrors({ price: ['Enter a valid price greater than 0'] })
      setLoading(false)
      return
    }

    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          price,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        if (data.details?.fieldErrors) {
          setFieldErrors(data.details.fieldErrors)
        }
        throw new Error(data.details?.fieldErrors ? 'Please fix the highlighted fields' : (data.error || 'Failed to create product'))
      }

      router.push('/dashboard?tab=products')
      router.refresh()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Create New Product</h1>
        <p className={styles.subtitle}>Fill in the details to generate your payment link.</p>
      </header>

      <Card className={styles.card}>
        <form onSubmit={handleSubmit} className={styles.formLayout}>
          <div className={styles.formFields}>
            <Input
              id="name"
              label="Product Name"
              placeholder="e.g. Black Hoodie"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />

            <div className={styles.textareaGroup}>
              <label htmlFor="description" className={styles.label}>Description</label>
              <textarea
                id="description"
                className={styles.textarea}
                placeholder="Tell your customers about the product..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                required
              />
            </div>

              <div className={styles.fieldGroup}>
                <Input
                  id="price"
                  label="Price (₦)"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  required
                />
                {fieldErrors.price?.map((msg, i) => (
                  <p key={i} className={styles.fieldError}>{msg}</p>
                ))}
              </div>

            {error && <p className={styles.error}>{error}</p>}
            {fieldErrors.name && <p className={styles.fieldError}>{fieldErrors.name[0]}</p>}
            {fieldErrors.description && <p className={styles.fieldError}>{fieldErrors.description[0]}</p>}
            {fieldErrors.imageUrl && <p className={styles.fieldError}>{fieldErrors.imageUrl[0]}</p>}

            <div className={styles.actions}>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading || !formData.imageUrl}>
                {loading ? 'Creating...' : 'Create Product Link'}
              </Button>
            </div>
          </div>

          <div className={styles.imageSection}>
            <label className={styles.imageLabel}>Product Image</label>
            <div
              className={styles.imageUploadBox}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add(styles.dragOver) }}
              onDragLeave={(e) => { e.currentTarget.classList.remove(styles.dragOver) }}
              onDrop={(e) => {
                e.preventDefault()
                e.currentTarget.classList.remove(styles.dragOver)
                const file = e.dataTransfer.files?.[0]
                if (file) {
                  const input = fileRef.current
                  if (input) {
                    const dt = new DataTransfer()
                    dt.items.add(file)
                    input.files = dt.files
                    input.dispatchEvent(new Event('change', { bubbles: true }))
                  }
                }
              }}
            >
              {preview ? (
                <img src={preview} alt="Preview" className={styles.imagePreview} />
              ) : (
                <div className={styles.imagePlaceholder}>
                  <span className={styles.imagePlaceholderIcon}>+</span>
                  <span className={styles.imagePlaceholderText}>Click or drag image</span>
                  <span className={styles.imagePlaceholderHint}>PNG, JPG or WEBP · Max 5MB</span>
                </div>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              style={{ display: 'none' }}
            />
            {uploading && <span className={styles.uploadingText}>Uploading...</span>}
            {formData.imageUrl && !uploading && (
              <span className={styles.uploadedText}>Uploaded successfully</span>
            )}
          </div>
        </form>
      </Card>
    </div>
  )
}
