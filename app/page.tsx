import { NewPasteForm } from '@/components/new-paste-form';

export default function Home() {
  return (
    <>
      <h1>Share a text</h1>
      <p className="lead">Write or paste it below and send the link to someone.</p>
      <NewPasteForm />
    </>
  );
}
