import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
import { app } from 'electron'
import type { VaultStatus } from '../shared/types'

/**
 * Credential vault ("cofre"). Secrets are encrypted at rest with AES-256-GCM
 * using a key derived from a user-chosen master password (scrypt). The derived
 * key lives only in memory and only while unlocked — locking or quitting the
 * app drops it, so the secrets can't be read without the password again.
 *
 * The stored file never contains the password or the key, only: the scrypt
 * salt, a verifier blob (to check the password on unlock), and the encrypted
 * secret values.
 */

interface Enc {
  iv: string
  tag: string
  data: string
}

interface VaultFile {
  version: 1
  salt: string
  verifier: Enc
  entries: Record<string, Enc>
}

const VERIFIER_PLAINTEXT = 'cofre-ok'
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

let file: VaultFile | null = null
let sessionKey: Buffer | null = null

function vaultPath(): string {
  return join(app.getPath('userData'), 'vault.json')
}

function deriveKey(password: string, saltB64: string): Buffer {
  return scryptSync(password, Buffer.from(saltB64, 'base64'), 32, SCRYPT)
}

function encrypt(plaintext: string, key: Buffer): Enc {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const data = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64')
  }
}

function decrypt(enc: Enc, key: Buffer): string {
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(enc.iv, 'base64'))
  decipher.setAuthTag(Buffer.from(enc.tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(enc.data, 'base64')), decipher.final()]).toString(
    'utf8'
  )
}

function persist(): void {
  if (!file) return
  const path = vaultPath()
  const tmp = `${path}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(file, null, 2), 'utf-8')
  renameSync(tmp, path)
}

export function loadVault(): void {
  try {
    if (existsSync(vaultPath())) {
      file = JSON.parse(readFileSync(vaultPath(), 'utf-8')) as VaultFile
    }
  } catch {
    file = null
  }
}

export function getVaultStatus(): VaultStatus {
  return {
    initialized: file != null,
    unlocked: sessionKey != null,
    keys: file ? Object.keys(file.entries).sort() : []
  }
}

/** First-time setup: choose the master password. Also unlocks the session. */
export function setupVault(password: string): VaultStatus {
  if (file) throw new Error('O cofre já foi configurado.')
  if (!password || password.length < 4) throw new Error('A senha-mestra precisa ter ao menos 4 caracteres.')
  const salt = randomBytes(16).toString('base64')
  const key = deriveKey(password, salt)
  file = { version: 1, salt, verifier: encrypt(VERIFIER_PLAINTEXT, key), entries: {} }
  persist()
  sessionKey = key
  return getVaultStatus()
}

/** Unlock for this session by verifying the master password. */
export function unlockVault(password: string): VaultStatus {
  if (!file) throw new Error('O cofre ainda não foi configurado.')
  const key = deriveKey(password, file.salt)
  try {
    if (decrypt(file.verifier, key) !== VERIFIER_PLAINTEXT) throw new Error('mismatch')
  } catch {
    throw new Error('Senha-mestra incorreta.')
  }
  sessionKey = key
  return getVaultStatus()
}

export function lockVault(): VaultStatus {
  sessionKey = null
  return getVaultStatus()
}

export function isVaultUnlocked(): boolean {
  return sessionKey != null
}

export function setSecret(key: string, value: string): VaultStatus {
  if (!file || !sessionKey) throw new Error('Desbloqueie o cofre primeiro.')
  const name = key.trim()
  if (!name) throw new Error('Informe um nome para o segredo.')
  file.entries[name] = encrypt(value, sessionKey)
  persist()
  return getVaultStatus()
}

export function removeSecret(key: string): VaultStatus {
  if (!file) return getVaultStatus()
  delete file.entries[key]
  persist()
  return getVaultStatus()
}

/** Decrypt a secret for use by the automation runner. Returns null if missing. */
export function getSecret(key: string): string | null {
  if (!file || !sessionKey) throw new Error('Cofre bloqueado.')
  const enc = file.entries[key]
  return enc ? decrypt(enc, sessionKey) : null
}

export function hasSecret(key: string): boolean {
  return file != null && key in file.entries
}
