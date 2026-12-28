import Link from "next/link";
import CourseCard from "@/components/CourseCard";
import { fetchActiveFeaturedSlugs } from "@/lib/featured-courses";
import { getLiveCourse } from "@/lib/course-catalog";
import SectionHeading, { BookIcon } from "@/components/home/SectionHeading";

export default async function FeaturedCourses({
  title,
  description,
}: {
  title?: string;
  description?: string;
} = {}) {
  const slugs = await fetchActiveFeaturedSlugs();
  const featured = (
    await Promise.all(slugs.map((slug) => getLiveCourse(slug)))
  ).filter((course) => course !== undefined);

  // No ★ Featured courses in the Admin Panel → nothing to show.
  if (featured.length === 0) return null;

  return (
    <section id="featured-courses" className="scroll-mt-24 border-t border-ink/5 bg-dark-950">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <SectionHeading icon={BookIcon}>Start Your Journey With a Featured Course</SectionHeading>

        <div
          className={`mx-auto mt-12 grid gap-5 sm:gap-6 ${
            featured.length > 2 ? "max-w-5xl sm:grid-cols-2 lg:grid-cols-3" : "max-w-4xl sm:grid-cols-2"
          }`}
        >
          {featured.map((course) => (
            <CourseCard key={course.slug} course={course} />
          ))}
        </div>

        <div className="mt-10 text-center">
          <Link
            href="/courses"
            className="ms-btn-secondary px-6 py-3"
          >
            View All Courses
          </Link>
        </div>
      </div>
    </section>
  );
}
