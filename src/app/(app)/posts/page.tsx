import { LayoutDashboard } from "lucide-react";
import { MetricsPost } from "@/components/post/MetricsPost";
import { PageHeader } from "@/components/ui";

export default function PostsPage() {
  return (
    <>
      <PageHeader icon={LayoutDashboard} color="bg-green" title="Post generator" />
      <MetricsPost />
    </>
  );
}
