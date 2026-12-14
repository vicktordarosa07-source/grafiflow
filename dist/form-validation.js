export function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

export function maskBrazilianPhone(value) {
  const digits = digitsOnly(value).slice(0, 11);
  if (!digits) return '';
  const area = digits.slice(0, 2);
  const rest = digits.slice(2);
  if (digits.length <= 2) return `(${area}`;
  if (digits.length <= 10) return `(${area}) ${rest.slice(0, 4)}${rest.length > 4 ? `-${rest.slice(4, 8)}` : ''}`;
  return `(${area}) ${rest.slice(0, 5)}${rest.length > 5 ? `-${rest.slice(5, 9)}` : ''}`;
}

export function maskCpfCnpj(value) {
  const digits = digitsOnly(value).slice(0, 14);
  if (digits.length <= 11) {
    return digits.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
  }
  return digits.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3/$4').replace(/(\d{4})(\d)/, '$1-$2');
}

export function maskBrazilianPostalCode(value) {
  const digits = digitsOnly(value).slice(0, 8);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

export function isValidBrazilianPhone(value, { required = false } = {}) {
  const digits = digitsOnly(value);
  if (!digits.length) return !required;
  if (digits.length !== 10 && digits.length !== 11) return false;
  const ddd = Number(digits.slice(0, 2));
  const validDdds = new Set([11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99]);
  return validDdds.has(ddd);
}

function validCpf(digits) {
  if (digits.length !== 11 || /^([0-9])\1{10}$/.test(digits)) return false;
  const check = (length) => {
    const sum = digits.slice(0, length).split('').reduce((total, digit, index) => total + Number(digit) * (length + 1 - index), 0);
    const result = (sum * 10) % 11;
    return (result === 10 ? 0 : result) === Number(digits[length]);
  };
  return check(9) && check(10);
}

function validCnpj(digits) {
  if (digits.length !== 14 || /^([0-9])\1{13}$/.test(digits)) return false;
  const digitFor = (base, weights) => {
    const sum = base.split('').reduce((total, digit, index) => total + Number(digit) * weights[index], 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  const first = digitFor(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const second = digitFor(digits.slice(0, 12) + first, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return first === Number(digits[12]) && second === Number(digits[13]);
}

export function isValidCpfCnpj(value, { required = false } = {}) {
  const digits = digitsOnly(value);
  if (!digits) return !required;
  return digits.length === 11 ? validCpf(digits) : digits.length === 14 && validCnpj(digits);
}

export function isValidEmail(value, { required = false } = {}) {
  const email = String(value || '').trim();
  if (!email) return !required;
  if (email.length > 254 || /\s/.test(email)) return false;
  const [local, domain, ...extra] = email.split('@');
  if (!local || !domain || extra.length || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = domain.split('.');
  return labels.length >= 2
    && labels.every((label) => label.length > 0 && label.length <= 63 && /^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(label))
    && /^[a-z]{2,}$/i.test(labels.at(-1));
}
