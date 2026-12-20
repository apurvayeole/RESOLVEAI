const BASE_URL = 'http://localhost:3000';

export async function apiFetch(path, options = {}) {
  const response = await fetch(BASE_URL + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + localStorage.getItem('token'),
      ...options.headers,
    },
  });
  return response;
}
