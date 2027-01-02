import { fetchMentors, type Mentor } from "@/lib/mentors";
import SectionHeading, { MentorIcon } from "@/components/home/SectionHeading";

function mentorRoles(mentor: Mentor): string[] {
  const roles: string[] = [];
  if (mentor.isFounder) roles.push("Founder of MediSpark");
  if (mentor.isCoFounder) roles.push("Co-Founder of MediSpark");
  if (mentor.isDeveloper) roles.push("Developer of MediSpark");
  return roles;
}

export default async function Mentors() {
  const mentors = (await fetchMentors()).filter((mentor) => mentor.isActive);

  const gridLayout =
    mentors.length === 1
      ? "max-w-[320px] sm:grid-cols-1"
      : mentors.length === 2
        ? "max-w-2xl sm:grid-cols-2"
        : mentors.length === 4
          ? "max-w-6xl sm:grid-cols-2 lg:grid-cols-4"
          : mentors.length % 3 === 0
            ? "max-w-5xl sm:grid-cols-3"
            : "max-w-6xl sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

  return (
    <section id="mentors" className="relative scroll-mt-24 overflow-hidden border-t border-ink/5 bg-dark-950">
      <div className="pointer-events-none absolute inset-0 bg-grid-lines opacity-50" />
      <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <SectionHeading icon={MentorIcon}>Meet With Our Mentors</SectionHeading>

        {mentors.length === 0 ? (
          <p className="mt-12 text-center text-sm text-neutral-500">
            Mentor profiles are coming soon.
          </p>
        ) : (
          <div
            className={`no-scrollbar -mx-4 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-auto sm:grid sm:snap-none sm:overflow-visible sm:gap-5 sm:px-0 sm:pb-0 ${gridLayout}`}
          >
            {mentors.map((mentor) => {
              const roles = mentorRoles(mentor);

              return (
                <article
                  key={mentor.id}
                  className="group relative aspect-[3/4] w-[70vw] max-w-[270px] shrink-0 snap-start overflow-hidden rounded-[22px] border border-white/10 bg-dark-900 shadow-[0_18px_45px_-24px_rgba(0,0,0,0.9)] transition duration-500 ease-out hover:-translate-y-1 hover:border-primary-500/40 hover:shadow-[0_28px_60px_-24px_rgba(0,0,0,0.95)] sm:w-auto sm:max-w-none"
                >
                  {mentor.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={mentor.photoUrl}
                      alt={mentor.name}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover object-[50%_25%] transition-transform duration-700 ease-out will-change-transform group-hover:scale-[1.045]"
                    />
                  ) : (
                    <div
                      aria-hidden
                      className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_30%_18%,rgba(214,21,50,0.28),transparent_55%),linear-gradient(160deg,#171a21,#080a0f)]"
                    >
                      <span className="font-display text-6xl font-bold text-white/15">
                        {mentor.initials}
                      </span>
                    </div>
                  )}

                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-black/90 via-black/45 to-transparent"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-primary-600/30 via-primary-600/10 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                  />

                  <div className="relative flex h-full flex-col justify-end p-5 sm:p-6">
                    <h3 className="font-display text-[1.2rem] font-bold leading-tight tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] sm:text-[1.3rem]">
                      {mentor.name}
                    </h3>
                    {mentor.qualification ? (
                      <p className="mt-1 text-sm font-semibold leading-snug text-white/85">
                        {mentor.qualification}
                      </p>
                    ) : null}
                    {mentor.subject ? (
                      <p className="mt-1 text-[13px] font-medium leading-snug text-white/75">
                        {mentor.subject}
                      </p>
                    ) : null}
                    {roles.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {roles.map((role) => (
                          <span
                            key={role}
                            className="rounded-full border border-white/20 bg-black/25 px-2.5 py-1 text-[10px] font-semibold leading-none tracking-wide text-white/90 backdrop-blur-sm"
                          >
                            {role}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
