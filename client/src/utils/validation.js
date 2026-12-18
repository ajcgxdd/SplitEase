// Client-side validation mirroring the server rules. Each validator returns
// an object of { field: message }; an empty object means the input is valid.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email) {
  return EMAIL_PATTERN.test(String(email).trim());
}

export function validateRegister({ name, email, password, confirmPassword }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Name is required';
  else if (name.trim().length > 50) errors.name = 'Name must be at most 50 characters';
  if (!email.trim()) errors.email = 'Email is required';
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  else if (password.length < 8) errors.password = 'Password must be at least 8 characters';
  if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match';
  return errors;
}

export function validateLogin({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Email is required';
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  return errors;
}

export function validateGroup({ name, description }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Group name is required';
  else if (name.trim().length > 60) errors.name = 'Group name must be at most 60 characters';
  if (description.trim().length > 200) errors.description = 'Description must be at most 200 characters';
  return errors;
}
