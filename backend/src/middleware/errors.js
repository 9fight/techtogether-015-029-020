export class AppError extends Error {
  constructor(message, status = 500) {
    super(message)
    this.name = 'AppError'
    this.status = status
  }
}

export function notFoundHandler(_request, response) {
  response.status(404).json({ error: 'Not found' })
}

export function errorHandler(error, _request, response, _next) {
  console.error(error)

  if (error instanceof AppError) {
    return response.status(error.status).json({ error: error.message })
  }

  const status = error.status || 500
  const message = status >= 500 ? 'Internal Server Error' : (error.message || 'Internal Server Error')
  response.status(status).json({ error: message })
}
