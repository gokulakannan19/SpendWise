import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export default function PrivacyPolicy({ signedIn, themeToggle }: { signedIn: boolean; themeToggle: ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <div className="mb-5 flex items-center justify-between">
        <Link to={signedIn ? '/settings' : '/signup'} className="font-medium underline">
          {signedIn ? 'Back to Settings' : 'Back to sign up'}
        </Link>
        {themeToggle}
      </div>
      <article className="panel space-y-4 p-5 leading-relaxed sm:p-8">
        <h1 className="text-2xl font-bold">Privacy Policy</h1>
        <h2 className="text-lg font-semibold">Your account</h2>
        <p>
          SpendWise uses Supabase Auth to sign you in with your email and password and to handle
          password resets. Your account has a unique ID that links your records to you. Your browser
          stores your sign-in session and theme preference. Log out on shared devices.
        </p>
        <h2 className="text-lg font-semibold">Your financial information</h2>
        <p>
          SpendWise stores your categories, income and expenses, budgets, recurring schedules,
          savings goals and contributions. These can include amounts, dates, payment methods,
          descriptions and notes. We use these records to show your history, balances and reports.
          Please do not enter bank passwords or card numbers in notes.
        </p>
        <h2 className="text-lg font-semibold">Where data is stored</h2>
        <p>
          Supabase hosts your account and the PostgreSQL database that stores your financial
          records. The installed app caches files needed to display the interface on your device.
        </p>
        <p>[To confirm: hosting region, retention periods and backup deletion schedule.]</p>
        <h2 className="text-lg font-semibold">Export or delete your data</h2>
        <p>
          While online, open Settings and choose Export My Data to download your financial records
          as JSON. Keep the file private. It does not include your password or sign-in session.
        </p>
        <p>
          To permanently remove your account and financial records from the live database, log in
          with your password and choose Delete Account in Settings within five minutes. Follow the
          confirmation prompt. This cannot be undone and does not remove copies you downloaded.
        </p>
        <h2 className="text-lg font-semibold">Contact the developer</h2>
        <p>For privacy questions or help with your data, email [developer contact email to confirm].</p>
      </article>
    </main>
  )
}
