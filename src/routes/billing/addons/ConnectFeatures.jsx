import CheckIcon from '@mui/icons-material/Check';
import { FEATURE_GROUPS } from './weperConnectModel';

export function ConnectFeatures() {
  return (
    <div className="connect-features">
      {FEATURE_GROUPS.map((group) => (
        <section key={group.title}>
          <h3>{group.title}</h3>
          <ul>
            {group.items.map((item) => <li key={item}><CheckIcon aria-hidden="true" />{item}</li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Linhas de valor. A última pode ser o total. */
export function ConnectLines({ rows, total }) {
  return (
    <dl className="connect-lines">
      {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      {total ? <div className="is-total"><dt>{total[0]}</dt><dd aria-live="polite">{total[1]}</dd></div> : null}
    </dl>
  );
}
