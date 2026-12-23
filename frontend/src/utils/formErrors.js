const LARAVEL_MESSAGE_MAP_PL = {
  'The email has already been taken.': 'Konto z tym adresem e-mail już istnieje.',
  'The email field must be a valid email address.': 'Podaj prawidłowy adres e-mail.',
  'The email field is required.': 'Podaj adres e-mail.',
  'The name field is required.': 'Podaj imię i nazwisko lub nazwę konta.',
  'The password field is required.': 'Wpisz hasło.',
  'The password field must be at least 8 characters.': 'Hasło musi mieć co najmniej 8 znaków.',
  'The password field confirmation does not match.': 'Hasła nie są identyczne.',
  'The password confirmation field does not match.': 'Hasła nie są identyczne.',
  'The token field is required.': 'Wpisz token resetujący.',
  'The totp code field must be 6 digits.': 'Kod 2FA musi składać się dokładnie z 6 cyfr.',
  'The code field must be 6 digits.': 'Kod 2FA musi składać się dokładnie z 6 cyfr.',
  'The current password field is required when password is present.':
    'Podaj obecne hasło, aby ustawić nowe.',
  'The given data was invalid.': 'Sprawdź poprawność danych w formularzu.',
  'Too Many Attempts.': 'Zbyt wiele prób w krótkim czasie. Odczekaj chwilę i spróbuj ponownie.',
}

const LARAVEL_MESSAGE_MAP_EN = {
  'The email has already been taken.': 'An account with this email address already exists.',
  'The email field must be a valid email address.': 'Enter a valid email address.',
  'The password field must be at least 8 characters.': 'Password must be at least 8 characters.',
  'The password field confirmation does not match.': 'Passwords do not match.',
  'The password confirmation field does not match.': 'Passwords do not match.',
  'The totp code field must be 6 digits.': 'The 2FA code must be exactly 6 digits.',
  'The code field must be 6 digits.': 'The 2FA code must be exactly 6 digits.',
  'Too Many Attempts.': 'Too many attempts. Please wait a moment and try again.',
  'Nieprawidłowy adres e-mail lub hasło.': 'Invalid email address or password.',
  'Twoje konto zostało zablokowane przez administratora.': 'Your account has been blocked by an administrator.',
  'Nieprawidłowe obecne hasło.': 'Incorrect current password.',
  'Nieprawidłowy kod uwierzytelniający TOTP.': 'Invalid 2FA verification code.',
  'Nieprawidłowy 6-cyfrowy kod. Spróbuj ponownie.': 'Invalid 6-digit code. Please try again.',
  'Nieprawidłowy kod weryfikacyjny.': 'Invalid verification code.',
  'Nieprawidłowy lub nieaktualny token resetu hasła.': 'Invalid or expired password reset token.',
  'Token resetu hasła wygasł. Wygeneruj nowy.': 'Password reset token has expired. Request a new one.',
  'Wystąpił błąd połączenia z serwerem.': 'Could not connect to the server.',
  'Sprawdź poprawność pól formularza.': 'Please check the form fields.',
  'Zbyt wiele prób w krótkim czasie. Odczekaj chwilę i spróbuj ponownie.':
    'Too many attempts. Please wait a moment and try again.',
  'Błąd po stronie serwera API.': 'API server error.',
}

const FIELD_LABELS_PL = {
  email: 'adres e-mail',
  name: 'imię i nazwisko',
  password: 'hasło',
  current_password: 'obecne hasło',
  password_confirmation: 'powtórzenie hasła',
  token: 'token resetujący',
  totp_code: 'kod 2FA',
  code: 'kod 2FA',
  spoldzielnia_id: 'spółdzielnia',
  osiedle_id: 'osiedle',
  klastr_id: 'segment AI',
  data_od: 'data początkowa',
  data_do: 'data końcowa',
  stawka_min: 'minimalna stawka',
  stawka_max: 'maksymalna stawka',
  cena_min: 'minimalna cena',
  cena_max: 'maksymalna cena',
  metraz_min: 'minimalny metraż',
  metraz_max: 'maksymalny metraż',
  komentarz: 'komentarz',
  q: 'wyszukiwana fraza',
}

const FIELD_LABELS_EN = {
  email: 'email address',
  name: 'full name',
  password: 'password',
  current_password: 'current password',
  password_confirmation: 'password confirmation',
  token: 'reset token',
  totp_code: '2FA code',
  code: '2FA code',
  spoldzielnia_id: 'cooperative',
  osiedle_id: 'district',
  klastr_id: 'AI segment',
  data_od: 'start date',
  data_do: 'end date',
  stawka_min: 'minimum rate',
  stawka_max: 'maximum rate',
  cena_min: 'minimum price',
  cena_max: 'maximum price',
  metraz_min: 'minimum area',
  metraz_max: 'maximum area',
  komentarz: 'comment',
  q: 'search query',
}

function getReadableField(rawField, language) {
  const key = rawField.trim().toLowerCase().replace(/\s+/g, '_')
  const labels = language === 'en' ? FIELD_LABELS_EN : FIELD_LABELS_PL
  if (labels[key]) {
    return labels[key]
  }
  return rawField.replace(/_/g, ' ')
}

export function formatValidationMessage(rawMessage, language = 'pl') {
  if (typeof rawMessage !== 'string') {
    return ''
  }

  const trimmed = rawMessage.trim()
  if (!trimmed) {
    return ''
  }

  const dictionary = language === 'en' ? LARAVEL_MESSAGE_MAP_EN : LARAVEL_MESSAGE_MAP_PL
  if (dictionary[trimmed]) {
    return dictionary[trimmed]
  }

  if (language === 'pl') {
    let match = trimmed.match(/^The selected (.+) is invalid\.$/i)
    if (match) {
      return `Wybrana wartość dla pola „${getReadableField(match[1], 'pl')}” jest nieprawidłowa.`
    }

    match = trimmed.match(/^The (.+) field is required\.$/i)
    if (match) {
      return `Pole „${getReadableField(match[1], 'pl')}” jest wymagane.`
    }

    match = trimmed.match(/^The (.+) field must be a number\.$/i)
    if (match) {
      return `Pole „${getReadableField(match[1], 'pl')}” musi być liczbą.`
    }

    match = trimmed.match(/^The (.+) field must be an integer\.$/i)
    if (match) {
      return `Pole „${getReadableField(match[1], 'pl')}” musi być liczbą całkowitą.`
    }

    match = trimmed.match(/^The (.+) field must be a valid date\.$/i)
    if (match) {
      return `Pole „${getReadableField(match[1], 'pl')}” musi zawierać prawidłową datę.`
    }

    match = trimmed.match(/^The (.+) field must be a date after or equal to (.+)\.$/i)
    if (match) {
      return `Pole „${getReadableField(match[1], 'pl')}” nie może być wcześniejsze niż ${getReadableField(match[2], 'pl')}.`
    }

    match = trimmed.match(/^The (.+) field must be at least (\d+)( characters)?\.$/i)
    if (match) {
      const unit = match[3] ? ' znaków' : ''
      return `Pole „${getReadableField(match[1], 'pl')}” musi mieć co najmniej ${match[2]}${unit}.`
    }

    match = trimmed.match(/^The (.+) field must be (\d+) digits\.$/i)
    if (match) {
      return `Pole „${getReadableField(match[1], 'pl')}” musi składać się z ${match[2]} cyfr.`
    }

    match = trimmed.match(/^The (.+) field must not be greater than (\d+)( characters)?\.$/i)
    if (match) {
      const unit = match[3] ? ' znaków' : ''
      return `Pole „${getReadableField(match[1], 'pl')}” nie może przekraczać ${match[2]}${unit}.`
    }
  }

  return trimmed
}

export function isGenericValidationSummary(message) {
  if (typeof message !== 'string') {
    return true
  }

  const normalized = message.trim()
  if (!normalized) {
    return true
  }

  return (
    normalized === 'The given data was invalid.' ||
    normalized === 'Sprawdź poprawność pól formularza.' ||
    normalized === 'Sprawdź poprawność danych w formularzu.' ||
    /\(and \d+ more errors?\)\.?$/i.test(normalized)
  )
}

export function getFieldError(errors, field, language = 'pl') {
  if (!errors || typeof errors !== 'object' || !field) {
    return ''
  }

  const value = errors[field]
  if (Array.isArray(value)) {
    const first = value.find((item) => typeof item === 'string' && item.trim() !== '')
    return first ? formatValidationMessage(first, language) : ''
  }

  if (typeof value === 'string' && value.trim() !== '') {
    return formatValidationMessage(value, language)
  }

  return ''
}

export function flattenValidationErrors(errors, language = 'pl') {
  if (!errors || typeof errors !== 'object') {
    return []
  }

  const list = []
  for (const [field, value] of Object.entries(errors)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === 'string' && item.trim() !== '') {
          list.push({ field, message: formatValidationMessage(item, language) })
        }
      }
    } else if (typeof value === 'string' && value.trim() !== '') {
      list.push({ field, message: formatValidationMessage(value, language) })
    }
  }

  return list
}

export function hasValidationErrors(errors) {
  return flattenValidationErrors(errors).length > 0
}
