export const RENT_DIFF_THRESHOLD = 0.05

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024

export function computeRentComparison(czynszRaw, metrazRaw, spoldzielnia) {
  const czynsz = czynszRaw === '' || czynszRaw === null || czynszRaw === undefined
    ? null
    : Number(String(czynszRaw).replace(',', '.'))
  const metraz = metrazRaw === '' || metrazRaw === null || metrazRaw === undefined
    ? null
    : Number(String(metrazRaw).replace(',', '.'))

  const validCalc =
    Number.isFinite(czynsz) &&
    czynsz > 0 &&
    Number.isFinite(metraz) &&
    metraz > 0

  const wyliczonaM2 = validCalc ? Math.round((czynsz / metraz) * 100) / 100 : null

  if (!spoldzielnia) {
    return {
      state: 'no_coop',
      wyliczonaM2,
      aktualnaM2: null,
      roznicaM2: null,
      absRoznicaM2: null,
      pct: null,
      spoldzielniaLabel: null,
    }
  }

  const aktualnaM2 = Math.round(Number(spoldzielnia.aktualny_czynsz_m2) * 100) / 100
  const spoldzielniaLabel = spoldzielnia.skrot || spoldzielnia.nazwa

  if (!validCalc) {
    return {
      state: 'awaiting_rent',
      wyliczonaM2: null,
      aktualnaM2,
      roznicaM2: null,
      absRoznicaM2: null,
      pct: null,
      spoldzielniaLabel,
    }
  }

  const roznicaM2 = Math.round((wyliczonaM2 - aktualnaM2) * 100) / 100
  const absRoznicaM2 = Math.abs(roznicaM2)
  const pct = aktualnaM2 > 0 ? Math.round((roznicaM2 / aktualnaM2) * 1000) / 10 : null

  if (absRoznicaM2 < RENT_DIFF_THRESHOLD) {
    return {
      state: 'match',
      wyliczonaM2,
      aktualnaM2,
      roznicaM2,
      absRoznicaM2,
      pct,
      spoldzielniaLabel,
    }
  }

  return {
    state: 'changed',
    wyliczonaM2,
    aktualnaM2,
    roznicaM2,
    absRoznicaM2,
    pct,
    spoldzielniaLabel,
  }
}

function parseOptionalNumber(raw) {
  if (raw === '' || raw === null || raw === undefined) {
    return null
  }
  const num = Number(String(raw).replace(',', '.'))
  return Number.isFinite(num) ? num : raw
}

export function buildListingPayload({
  values,
  imageFile,
  removeExistingImage,
  isEdit,
}) {
  const fields = {
    osiedle_id: values.osiedle_id ? Number(values.osiedle_id) : '',
    spoldzielnia_id: values.spoldzielnia_id ? Number(values.spoldzielnia_id) : null,
    tytul: values.tytul.trim(),
    opis: values.opis.trim() || null,
    telefon_kontaktowy: values.telefon_kontaktowy?.trim() || null,
    zapisz_telefon_w_profilu: Boolean(values.zapisz_telefon_w_profilu),
    cena: parseOptionalNumber(values.cena),
    metraz: parseOptionalNumber(values.metraz),
    liczba_pokoi: parseOptionalNumber(values.liczba_pokoi),
    czynsz: parseOptionalNumber(values.czynsz),
    pietro: parseOptionalNumber(values.pietro),
    rok_budowy: parseOptionalNumber(values.rok_budowy),
    lat: parseOptionalNumber(values.lat),
    lon: parseOptionalNumber(values.lon),
    aktywne: Boolean(values.aktywne),
  }

  const trimmedUrl = values.obrazek_url_input.trim()

  if (imageFile) {
    const formData = new FormData()
    if (isEdit) {
      formData.append('_method', 'PUT')
    }

    Object.entries(fields).forEach(([key, value]) => {
      if (key === 'aktywne' || key === 'zapisz_telefon_w_profilu') {
        formData.append(key, value ? '1' : '0')
        return
      }
      if (value === null || value === undefined || value === '') {
        if (
          isEdit
          || key === 'spoldzielnia_id'
          || key === 'czynsz'
          || key === 'opis'
          || key === 'telefon_kontaktowy'
        ) {
          formData.append(key, '')
        }
        return
      }
      formData.append(key, String(value))
    })

    formData.append('obrazek', imageFile)
    return { body: formData, isMultipart: true }
  }

  const jsonBody = { ...fields }
  if (removeExistingImage) {
    jsonBody.usun_obrazek = true
  } else if (trimmedUrl !== '') {
    jsonBody.obrazek = trimmedUrl
  }

  return { body: jsonBody, isMultipart: false }
}
