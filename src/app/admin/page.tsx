import { AdminHome } from '@/components/admin/admin-home';

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Admin</h1>
      <AdminHome />
    </main>
  );
}
