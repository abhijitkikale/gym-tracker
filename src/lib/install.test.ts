import { detectInstallKind } from './install'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1'
const base = { touchPoints: 5, standalone: false, hasPrompt: false }

test('detects the install kind per platform', () => {
  expect(detectInstallKind({ ...base, ua: IPHONE })).toBe('ios-safari')
  expect(detectInstallKind({ ...base, ua: IPHONE.replace('Version/17.0', 'CriOS/120') })).toBe('ios-other')
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15'
  expect(detectInstallKind({ ...base, ua: ipad })).toBe('ios-safari')
  expect(detectInstallKind({ ...base, ua: ipad, touchPoints: 0 })).toBe('none')
  expect(detectInstallKind({ ...base, ua: 'Linux; Android 14 Chrome/120', hasPrompt: true })).toBe('prompt')
  expect(detectInstallKind({ ...base, ua: IPHONE, standalone: true })).toBe('installed')
})
