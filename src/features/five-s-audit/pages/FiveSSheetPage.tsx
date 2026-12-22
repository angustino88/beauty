import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { skipToken } from '@reduxjs/toolkit/query';
import { ArrowLeft, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FiveSAnswerRead } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { formatDate } from '@/shared/utils/formatDate';
import { useGetFiveSSheetQuery, useMarkFiveSSheetPrintedMutation } from '../api';
import { AuditPageState } from '../components/AuditPageState';
import { checkNumbers, groupByPillar } from '../utils/pillars';
import { auditPath } from '../utils/paths';
import { targetTypeLabel } from '../utils/targets';

const BOXES = ['0', '1', '2', '3', '4', '5', 'N/A'];

/** A4 portrait, with room for the browser's own header and footer turned off. */
const PRINT_CSS = `
@page { size: A4 portrait; margin: 12mm; }
@media print {
  html, body { background: #fff !important; }
  .five-s-sheet { box-shadow: none !important; margin: 0 !important; padding: 0 !important; width: auto !important; }
  .five-s-sheet tr { break-inside: avoid; }
  .five-s-sheet section { break-inside: avoid-page; }
}
`;

function useQrCode(text: string | null) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!text) return;
    let alive = true;
    void import('qrcode').then(({ default: QRCode }) =>
      QRCode.toDataURL(text, { margin: 0, width: 192, errorCorrectionLevel: 'M' }).then((url) => alive && setDataUrl(url)),
    );
    return () => {
      alive = false;
    };
  }, [text]);
  return dataUrl;
}

function SheetRow({ answer, number, photoThreshold }: { answer: FiveSAnswerRead; number: number; photoThreshold: number }) {
  return (
    <tr className="tw:border-0 tw:border-b tw:border-solid tw:border-[rgb(0_0_0/0.4)] tw:align-top">
      <td className="tw:w-7 tw:py-1.5 tw:pr-1 tw:text-right tw:tabular-nums">{number}</td>
      <td className="tw:py-1.5 tw:pr-2">
        <div className="tw:font-medium">
          {answer.prompt}
          {answer.is_critical && <span className="tw:ml-1 tw:font-semibold">(critical)</span>}
        </div>
        {answer.guidance && <div className="tw:text-[9pt] tw:leading-snug tw:text-[rgb(0_0_0/0.7)]">{answer.guidance}</div>}
        {answer.hint && <div className="tw:text-[8pt] tw:leading-snug tw:text-[rgb(0_0_0/0.7)]">From the system: {answer.hint}</div>}
      </td>
      <td className="tw:w-[54mm] tw:py-1.5">
        <div className="tw:flex tw:gap-[1.5mm]">
          {BOXES.map((box) => (
            <span key={box} className="tw:flex tw:flex-col tw:items-center tw:text-[7pt]">
              <span className="tw:block tw:size-[5mm] tw:border tw:border-solid tw:border-[black]" />
              {box}
            </span>
          ))}
        </div>
        {answer.photo_rule.value !== 'never' && (
          <div className="tw:mt-0.5 tw:text-[7pt] tw:text-[rgb(0_0_0/0.7)]">{answer.photo_rule.value === 'always' ? 'Photo always' : `Photo if ${photoThreshold ? `0–${photoThreshold}` : '0'}`}</div>
        )}
      </td>
      <td className="tw:w-[18mm] tw:py-1.5">
        <span className="tw:block tw:h-[6mm] tw:border-0 tw:border-b tw:border-dotted tw:border-[black]" aria-label="Photo numbers" />
      </td>
      <td className="tw:w-[46mm] tw:py-1.5">
        <span className="tw:block tw:h-[6mm] tw:border-0 tw:border-b tw:border-dotted tw:border-[black]" />
        <span className="tw:block tw:h-[6mm] tw:border-0 tw:border-b tw:border-dotted tw:border-[black]" />
      </td>
    </tr>
  );
}

/**
 * The printable audit sheet (decision D1): boxes for 0–5 and N/A, a column for the P-numbers of the photos taken
 * at each check, lines for remarks, the open fixes from the last audit and space for new ones. The QR code opens
 * the entry screen for this audit on a company computer.
 */
export default function FiveSSheetPage() {
  const { auditId } = useParams();
  const id = auditId && /^\d+$/.test(auditId) ? Number(auditId) : undefined;
  const { data: sheet, isLoading, error, refetch, fulfilledTimeStamp } = useGetFiveSSheetQuery(id ?? skipToken);
  const [markPrinted] = useMarkFiveSSheetPrintedMutation();
  const entryUrl = id ? `${window.location.origin}${auditPath(id, 'enter')}` : null;
  const qr = useQrCode(entryUrl);

  useEffect(() => {
    if (!sheet) return;
    const previous = document.title;
    document.title = `5S sheet ${sheet.audit.code} ${sheet.audit.target.name}`;
    return () => {
      document.title = previous;
    };
  }, [sheet]);

  // Print from an effect: the refreshed hints are on the page only once this render is committed.
  const [printRequest, setPrintRequest] = useState<{ dataFrom: number } | null>(null);
  const printed = useRef(printRequest);
  useEffect(() => {
    if (!printRequest || printed.current === printRequest || (fulfilledTimeStamp ?? 0) < printRequest.dataFrom) return;
    printed.current = printRequest;
    window.print();
  }, [printRequest, fulfilledTimeStamp]);

  if (!sheet || !id) return <AuditPageState isLoading={isLoading} error={error} />;
  const { audit } = sheet;

  const print = async () => {
    let dataFrom = 0;
    if (audit.capabilities.can_start || audit.capabilities.can_enter) {
      try {
        // Recording the print starts a scheduled audit and refreshes the hints: print the sheet as it is after that.
        await markPrinted(id).unwrap();
        dataFrom = (await refetch()).fulfilledTimeStamp ?? 0;
      } catch (err) {
        notify.error('Could not record the print', { description: getApiErrorMessage(err, 'The sheet still prints.') });
      }
    }
    setPrintRequest({ dataFrom });
  };

  const numbers = checkNumbers(audit.answers);
  return (
    <div className="tw:min-h-screen tw:bg-surface-muted tw:print:bg-[white]">
      <style>{PRINT_CSS}</style>
      <div className="tw:sticky tw:top-0 tw:z-10 tw:flex tw:items-center tw:gap-3 tw:border-0 tw:border-b tw:border-solid tw:border-border tw:bg-surface tw:px-4 tw:py-2 tw:print:hidden">
        <Link to={auditPath(id, audit.entry_mode.value === 'paper' ? 'enter' : 'run')} className="tw:inline-flex tw:items-center tw:gap-1.5 tw:text-sm">
          <ArrowLeft className="tw:size-icon-sm" /> Back to the audit
        </Link>
        <span className="tw:flex-1 tw:text-sm tw:text-text-secondary">
          {audit.sheet_printed_at ? `Last printed ${formatDate(audit.sheet_printed_at)}` : 'Not printed yet'}
        </span>
        <Button onClick={print}>
          <Printer />
          Print sheet
        </Button>
      </div>

      <div className="five-s-sheet tw:mx-auto tw:my-6 tw:w-[210mm] tw:bg-[white] tw:p-[12mm] tw:font-sans tw:text-[10pt] tw:leading-snug tw:text-[black] tw:shadow-lg">
        <header className="tw:flex tw:gap-4 tw:border-0 tw:border-b-2 tw:border-solid tw:border-[black] tw:pb-3">
          <div className="tw:flex-1">
            <div className="tw:text-[8pt] tw:uppercase tw:tracking-wide">5S audit sheet · {audit.template_version.name}</div>
            <h1 className="tw:m-0 tw:text-[16pt] tw:font-bold">{audit.target.name}</h1>
            <div>
              {[targetTypeLabel(audit.target.type), audit.target_location].filter(Boolean).join(' · ')}
            </div>
            <dl className="tw:m-0 tw:mt-2 tw:grid tw:grid-cols-[auto_1fr_auto_1fr] tw:gap-x-3 tw:gap-y-1.5">
              <dt>Auditor</dt>
              <dd className="tw:m-0 tw:border-0 tw:border-b tw:border-dotted tw:border-[black]">{audit.auditor.display_name || audit.auditor.username}</dd>
              <dt>Walk date</dt>
              <dd className="tw:m-0 tw:border-0 tw:border-b tw:border-dotted tw:border-[black]">{audit.conducted_date ? formatDate(audit.conducted_date) : ''}</dd>
              <dt>Start time</dt>
              <dd className="tw:m-0 tw:border-0 tw:border-b tw:border-dotted tw:border-[black]" />
              <dt>End time</dt>
              <dd className="tw:m-0 tw:border-0 tw:border-b tw:border-dotted tw:border-[black]" />
            </dl>
          </div>
          <div className="tw:flex tw:w-[30mm] tw:flex-col tw:items-center tw:gap-1 tw:text-center">
            {qr ? <img src={qr} alt="QR code to the entry screen" className="tw:size-[26mm]" /> : <span className="tw:block tw:size-[26mm] tw:border tw:border-dashed tw:border-[rgb(0_0_0/0.4)]" />}
            <span className="tw:font-mono tw:text-[11pt] tw:font-bold">{audit.code}</span>
            <span className="tw:text-[7pt]">Scan on a company computer to enter results</span>
          </div>
        </header>

        <section className="tw:mt-3 tw:grid tw:grid-cols-2 tw:gap-3 tw:text-[8.5pt]">
          <div className="tw:border tw:border-solid tw:border-[black] tw:p-2">
            <strong>Scoring.</strong> Count the problems you see for each check. 5 = none, 4 = one, 3 = two, 2 = three, 1 = four, 0 = five or more.
            Tick N/A only when the check does not apply here.
          </div>
          <div className="tw:border tw:border-solid tw:border-[black] tw:p-2">
            <strong>Photos.</strong> {sheet.photo_notice || 'Take one overview photo from the door, and a photo of each problem.'} Write the photo
            number (P1, P2, in the order you took them) in the Photo column.
          </div>
        </section>

        {groupByPillar(audit.answers).map(({ pillar, items }) =>
          items.length ? (
            <section key={pillar.value} className="tw:mt-4">
              <h2 className="tw:m-0 tw:bg-[black] tw:[print-color-adjust:exact] tw:px-2 tw:py-0.5 tw:text-[10pt] tw:font-bold tw:text-[white]">{pillar.label}</h2>
              <table className="tw:w-full tw:border-collapse">
                <thead>
                  <tr className="tw:text-left tw:text-[7.5pt] tw:uppercase">
                    <th className="tw:py-1 tw:font-semibold">#</th>
                    <th className="tw:py-1 tw:font-semibold">Check</th>
                    <th className="tw:py-1 tw:font-semibold">Score</th>
                    <th className="tw:py-1 tw:font-semibold">Photo</th>
                    <th className="tw:py-1 tw:font-semibold">Remark</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((answer) => (
                    <SheetRow key={answer.id} answer={answer} number={numbers.get(answer.id) ?? 0} photoThreshold={audit.template_rules.photo_threshold} />
                  ))}
                </tbody>
              </table>
            </section>
          ) : null,
        )}

        {sheet.previous_open_fixes.length > 0 && (
          <section className="tw:mt-5">
            <h2 className="tw:m-0 tw:border-0 tw:border-b tw:border-solid tw:border-[black] tw:text-[10pt] tw:font-bold">Open fixes from the last audit: still a problem?</h2>
            <table className="tw:w-full tw:border-collapse tw:text-[9pt]">
              <tbody>
                {sheet.previous_open_fixes.map((fix) => (
                  <tr key={fix.id} className="tw:border-0 tw:border-b tw:border-solid tw:border-[rgb(0_0_0/0.4)]">
                    <td className="tw:py-1">{fix.title}</td>
                    <td className="tw:w-[36mm] tw:py-1">{fix.owner.display_name || fix.owner.username}</td>
                    <td className="tw:w-[24mm] tw:py-1">Due {formatDate(fix.due_date)}</td>
                    <td className="tw:w-[30mm] tw:py-1">
                      <span className="tw:mr-1 tw:inline-block tw:size-[3.5mm] tw:border tw:border-solid tw:border-[black] tw:align-middle" /> Fixed
                      <span className="tw:ml-2 tw:mr-1 tw:inline-block tw:size-[3.5mm] tw:border tw:border-solid tw:border-[black] tw:align-middle" /> Not
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <section className="tw:mt-5">
          <h2 className="tw:m-0 tw:border-0 tw:border-b tw:border-solid tw:border-[black] tw:text-[10pt] tw:font-bold">New problems to fix (check number, what, who)</h2>
          {[0, 1, 2, 3].map((line) => (
            <span key={line} className="tw:block tw:h-[7mm] tw:border-0 tw:border-b tw:border-dotted tw:border-[black]" />
          ))}
        </section>

        <footer className="tw:mt-5 tw:flex tw:justify-between tw:text-[7.5pt] tw:text-[rgb(0_0_0/0.7)]">
          <span>Sheet {audit.code} · printed {formatDate(new Date().toISOString())}</span>
          <span>Enter the results in Lab Mango soon after the walk.</span>
        </footer>
      </div>
    </div>
  );
}
