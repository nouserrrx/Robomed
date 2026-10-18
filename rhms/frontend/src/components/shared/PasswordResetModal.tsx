import React, { useState } from 'react'
import { X, Mail, KeyRound, CheckCircle2, AlertCircle, ArrowRight, Shield } from 'lucide-react'
import { authAPI } from '../../services/api'
import { useToast } from '../../context/ToastContext'

interface PasswordResetModalProps {
  isOpen: boolean
  onClose: () => void
  initialEmail?: string
}

export default function PasswordResetModal({
  isOpen,
  onClose,
  initialEmail = '',
}: PasswordResetModalProps) {
  const [step, setStep] = useState<'request' | 'confirm'>('request')
  const [email, setEmail] = useState(initialEmail)
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const { success } = useToast()

  if (!isOpen) return null

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      setError('Veuillez saisir votre adresse email.')
      return
    }

    setLoading(true)
    setError('')
    setMessage('')
    try {
      const res = await authAPI.requestPasswordReset(email.trim())
      setMessage(
        res?.message ||
          'Si cette adresse est associée à un compte, un email avec votre jeton de réinitialisation sécurisé vous a été envoyé.'
      )
      setStep('confirm')
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          "Impossible d'envoyer l'email de réinitialisation. Veuillez réessayer."
      )
    } finally {
      setLoading(false)
    }
  }

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token.trim()) {
      setError('Veuillez saisir le jeton reçu par email.')
      return
    }
    if (newPassword.length < 8) {
      setError('Le nouveau mot de passe doit comporter au moins 8 caractères.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const res = await authAPI.confirmPasswordReset(token.trim(), newPassword)
      success(
        'Mot de passe mis à jour',
        res?.message || 'Vous pouvez désormais vous connecter avec votre nouveau mot de passe.'
      )
      onClose()
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          'Jeton invalide ou expiré. Veuillez refaire une demande.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-white dark:bg-gray-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-gray-800 p-6 sm:p-8 overflow-hidden text-gray-900 dark:text-white">
        {/* Close Button */}
        <button
          onClick={onClose}
          type="button"
          className="absolute top-5 right-5 p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center font-bold">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold">Réinitialisation du Mot de Passe</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {step === 'request'
                ? 'Étape 1 : Demande de jeton sécurisé'
                : 'Étape 2 : Définition du nouveau mot de passe'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 rounded-xl flex items-start gap-2.5 text-xs text-red-600 dark:text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 rounded-xl flex items-start gap-2.5 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequest} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-gray-700 dark:text-gray-300">
                Votre adresse email de compte
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="exemple@robomed.org"
                  className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20 transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-secondary hover:bg-emerald-600 text-white font-bold text-sm shadow-md shadow-secondary/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? (
                <span>Envoi en cours...</span>
              ) : (
                <>
                  <span>Envoyer le jeton par email</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setStep('confirm')}
                className="text-xs text-secondary hover:underline font-medium"
              >
                Vous avez déjà un jeton ? Passer à l'étape 2
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-gray-700 dark:text-gray-300">
                Jeton reçu par email (valide 1h)
              </label>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Ex: 1:+uChFltXQb0=:..."
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-mono outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5 text-gray-700 dark:text-gray-300">
                Nouveau mot de passe (min. 8 caractères)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5 text-gray-700 dark:text-gray-300">
                Confirmer le nouveau mot de passe
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20 transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-secondary hover:bg-emerald-600 text-white font-bold text-sm shadow-md shadow-secondary/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? (
                <span>Mise à jour...</span>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  <span>Enregistrer le nouveau mot de passe</span>
                </>
              )}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setStep('request')}
                className="text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 font-medium"
              >
                ← Renvoyer un nouveau jeton
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
