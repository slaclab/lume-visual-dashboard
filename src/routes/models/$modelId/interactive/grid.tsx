import { createFileRoute } from '@tanstack/react-router';
import { loadDashboard } from '@components/grid/persistence/load';
import ModelGridPage from '@pages/ModelGridPage';

/** The model's interactive dashboard grid, opened on the layout the user last chose. */
export const Route = createFileRoute('/models/$modelId/interactive/grid')({
  loader: ({ params: { modelId } }) => loadDashboard(modelId, 'interactive'),
  // Saved layouts change outside the router, so read them afresh on every visit
  staleTime: 0,
  gcTime: 0,
  component: InteractiveGridRoute,
});

function InteractiveGridRoute() {
  const { modelId } = Route.useParams();
  const data = Route.useLoaderData();
  return <ModelGridPage key={modelId} modelId={modelId} mode="interactive" data={data} />;
}
