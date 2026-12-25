import CourseManager from "@/components/admin/CourseManager";

export const metadata = {
  title: "MBBS Academic Courses — MediSpark Admin",
  description: "Manage MBBS academic courses.",
};

export default function MbbsAcademicCoursesPage() {
  return (
    <CourseManager
      title="MBBS Academic Courses"
      description="Create and manage MBBS academic courses."
      categoryFilter="MBBS Academic"
    />
  );
}
