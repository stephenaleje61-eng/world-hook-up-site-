export function PrivacyPolicyPage({ onContactAdmin }: { onContactAdmin: () => void }) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 pb-24 space-y-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="text-3xl font-extrabold font-display text-white">Privacy Policy</h1>
        <p className="text-xs text-[#B9B0C5] mt-1">
          WORLD HOOK-UP &amp; FUN CHAT · Last updated November 2026
        </p>
      </div>

      <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5 text-sm text-[#B9B0C5] leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-lg font-bold font-display text-white">1. Strictly 18+ Adult Platform</h2>
          <p>
            WORLD HOOK-UP &amp; FUN CHAT is strictly intended for consenting adults aged 18 years or older. All published profiles represent adults aged 18+ who have given explicit consent for their profile and pictures to be featured.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold font-display text-white">2. No Public Account Requirement</h2>
          <p>
            Visitors may browse publicly published profiles and pictures without creating an account or submitting personal login credentials. Only private inquiry threads initiated via the CHAT WITH ADMIN button are stored in your browser and visible to the platform administrator.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold font-display text-white">3. Consent-Based Profiles &amp; Private Contact</h2>
          <p>
            Private personal phone numbers, home addresses, and administrator email details are never exposed publicly. All inquiries regarding published profiles are routed privately through our administrator message center.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold font-display text-white">4. Immediate Removal Requests</h2>
          <p>
            Anyone wishing to update or immediately remove a published profile or picture can contact the administrator directly using the button below.
          </p>
          <button
            type="button"
            onClick={onContactAdmin}
            className="mt-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-xs font-semibold"
          >
            CHAT WITH ADMIN / Request Removal
          </button>
        </section>
      </div>
    </div>
  );
}

export function TermsOfServicePage({ onContactAdmin }: { onContactAdmin: () => void }) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 pb-24 space-y-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="text-3xl font-extrabold font-display text-white">Terms of Service</h1>
        <p className="text-xs text-[#B9B0C5] mt-1">
          WORLD HOOK-UP &amp; FUN CHAT · Community &amp; Safety Standards
        </p>
      </div>

      <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5 text-sm text-[#B9B0C5] leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-lg font-bold font-display text-white">1. Adult Eligibility (18+)</h2>
          <p>
            You must be at least 18 years old and legally permitted to access adult social networking and connection services in your jurisdiction.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold font-display text-white">2. Respectful Conduct &amp; Zero Abuse</h2>
          <p>
            Harassment, non-consensual content, impersonation, spam, illegal solicitation, and abusive messages sent through private administrator inquiries are strictly prohibited and will be removed immediately.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold font-display text-white">3. Administration &amp; Moderation</h2>
          <p>
            The platform administrator manages all published listings, gallery images, and private inquiries, and reserves the right to deactivate, edit, or delete any listing or inappropriate message at any time.
          </p>
          <button
            type="button"
            onClick={onContactAdmin}
            className="mt-2 px-5 py-2.5 rounded-xl bg-[#271F36] border border-white/10 text-white text-xs font-semibold"
          >
            CHAT WITH ADMIN
          </button>
        </section>
      </div>
    </div>
  );
}
