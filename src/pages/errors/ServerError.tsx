import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';
import { BuddyResultArt, usePixelBuddyEnabled } from '@/features/pixel-buddy';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

export default function ServerError() {
  useDocumentTitle('Service unavailable');
  const navigate = useNavigate();
  const showBuddy = usePixelBuddyEnabled();

  return (
    <Result
      status={showBuddy ? undefined : '500'}
      icon={showBuddy ? <BuddyResultArt scene="serverError" caption="The server needs a minute. So does Pip." /> : undefined}
      title="Service temporarily unavailable"
      subTitle="The server could not complete your request. Please try again in a few moments."
      extra={(
        <Button type="primary" onClick={() => navigate(-1)}>
          Go Back
        </Button>
      )}
    />
  );
}
