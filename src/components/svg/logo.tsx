import { COMPANY } from '@/shared/config/company';

/** The company's name as a wordmark; takes its size and colour from where it is placed. */
export const CompanyMark = ({ className }: { className?: string }) => (
  <span className={className} title={COMPANY.name}>{COMPANY.name}</span>
);
