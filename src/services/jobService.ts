import type { JobListing, RemotiveResponse, WorkMode } from '../types'
// Di-bundle ke JS (bukan fetch dari public/) supaya fallback tetap jalan saat offline.
import fallbackJobs from '../data/magang-fallback.json'

export const REMOTIVE_URL = 'https://remotive.com/api/remote-jobs?category=software-dev&limit=30'

export type JobSource = 'remote' | 'local'

/** Ambil JSON lowongan dari `url`. Melempar Error jika HTTP gagal / format tidak sesuai. */
async function fetchJobsFrom(url: string, signal?: AbortSignal): Promise<JobListing[]> {
  const res = await fetch(url, { signal })
  if (!res.ok) {
    throw new Error(`Gagal memuat lowongan (HTTP ${res.status})`)
  }
  const data: unknown = await res.json()
  return normalizeJobs(data)
}

/** Pastikan bentuk data sesuai JobListing; `tags` dipakai sebagai requiredSkills. */
function normalizeJobs(data: unknown): JobListing[] {
  const list: unknown = Array.isArray(data) ? data : (data as Partial<RemotiveResponse> | null)?.jobs
  if (!Array.isArray(list)) {
    throw new Error('Format data lowongan tidak dikenali')
  }
  return (list as Partial<JobListing>[]).map((job) => ({
    id: Number(job.id),
    title: job.title ?? '(Tanpa judul)',
    company_name: job.company_name ?? '(Tanpa nama)',
    category: job.category ?? 'Lainnya',
    candidate_required_location: job.candidate_required_location ?? '-',
    salary: job.salary ?? '',
    tags: Array.isArray(job.tags) ? job.tags.filter((t): t is string => typeof t === 'string') : [],
    url: job.url,
    job_type: job.job_type,
    publication_date: job.publication_date,
  }))
}

/** Lowongan dari Remotive API (live). */
export function fetchRemoteJobs(signal?: AbortSignal): Promise<JobListing[]> {
  return fetchJobsFrom(REMOTIVE_URL, signal)
}

/** Lowongan dari src/data/magang-fallback.json (ter-bundle, tanpa jaringan). */
export function fetchLocalJobs(): Promise<JobListing[]> {
  return Promise.resolve().then(() => normalizeJobs(fallbackJobs))
}

/** Ambil lowongan sesuai sumber yang dipilih. */
export function fetchJobs(source: JobSource, signal?: AbortSignal): Promise<JobListing[]> {
  return source === 'remote' ? fetchRemoteJobs(signal) : fetchLocalJobs()
}

/** Required skill sebuah lowongan = field `tags`. */
export function getRequiredSkills(job: JobListing): string[] {
  return job.tags
}

/** Tebak mode kerja dari lokasi, misal "Surabaya (Hybrid)". Remotive = remote. */
export function inferWorkMode(job: JobListing): WorkMode {
  const location = job.candidate_required_location.toLowerCase()
  if (location.includes('hybrid')) return 'Hybrid'
  if (location.includes('onsite') || location.includes('on-site')) return 'Onsite'
  return 'Remote'
}
