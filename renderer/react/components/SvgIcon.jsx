import { icon } from '../../icons.js';

export function SvgIcon({ name, size = 15 }) {
  return <span className="icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon(name, size) }} />;
}
