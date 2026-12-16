export function getFieldError(errors, field) {
  if (!errors || typeof errors !== 'object' || !field) {
    return ''
  }

  const value = errors[field]
  if (Array.isArray(value)) {
    const first = value.find((item) => typeof item === 'string' && item.trim() !== '')
    return first || ''
  }

  if (typeof value === 'string' && value.trim() !== '') {
    return value
  }

  return ''
}

export function flattenValidationErrors(errors) {
  if (!errors || typeof errors !== 'object') {
    return []
  }

  const list = []
  for (const [field, value] of Object.entries(errors)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === 'string' && item.trim() !== '') {
          list.push({ field, message: item })
        }
      }
    } else if (typeof value === 'string' && value.trim() !== '') {
      list.push({ field, message: value })
    }
  }

  return list
}

export function hasValidationErrors(errors) {
  return flattenValidationErrors(errors).length > 0
}
