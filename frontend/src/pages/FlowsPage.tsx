import { useState, useEffect, useMemo } from 'react';
import { Title, Stack, Loader, Center, Tabs, Text, Card, Badge, Group, Box } from '@mantine/core';
import { ReactFlow, Background, Controls, type Node, type Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import ErrorState from '../components/ErrorState';

interface FlowStep {
  id: string;
  label: string;
  description: string;
  type: string;
}

interface Flow {
  id: string;
  name: string;
  description: string;
  steps: FlowStep[];
  connections: { source: string; target: string; label: string }[];
}

interface FlowsData {
  flows: Flow[];
}

const nodeWidth = 180;
const nodeHeight = 60;

function getLayoutedFlow(steps: FlowStep[], connections: { source: string; target: string; label: string }[]) {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'TB', nodesep: 50, ranksep: 70 });

  steps.forEach((step) => {
    g.setNode(step.id, { width: nodeWidth, height: nodeHeight });
  });

  connections.forEach((conn) => {
    g.setEdge(conn.source, conn.target);
  });

  dagre.layout(g);

  const nodes: Node[] = steps.map((step) => {
    const pos = g.node(step.id);
    return {
      id: step.id,
      position: { x: pos.x - nodeWidth / 2, y: pos.y - nodeHeight / 2 },
      data: { label: step.label, description: step.description, type: step.type },
      type: 'default',
      style: {
        background: step.type === 'start' ? '#228be6' : step.type === 'end' ? '#40c057' : '#1a1b1e',
        color: '#fff',
        border: '1px solid rgba(255,255,255,0.15)',
        borderRadius: 8,
        padding: '6px 10px',
        fontSize: 11,
        width: nodeWidth,
      },
    };
  });

  const edges: Edge[] = connections.map((conn, i) => ({
    id: `e-${conn.source}-${conn.target}-${i}`,
    source: conn.source,
    target: conn.target,
    label: conn.label,
    type: 'smoothstep',
    animated: true,
  }));

  return { nodes, edges };
}

export default function FlowsPage() {
  const [data, setData] = useState<FlowsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeFlow, setActiveFlow] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/flows');
      const json = await res.json();
      setData(json);
      if (json.flows?.length > 0) setActiveFlow(json.flows[0].id);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const currentFlow = useMemo(() => data?.flows.find((f) => f.id === activeFlow), [data, activeFlow]);

  const { nodes, edges } = useMemo(() => {
    if (!currentFlow) return { nodes: [], edges: [] };
    return getLayoutedFlow(currentFlow.steps, currentFlow.connections);
  }, [currentFlow]);

  if (loading) return <Center h={400}><Loader /></Center>;
  if (error || !data) return <ErrorState onRetry={fetchData} />;

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>关键流程</Title>
        <Text c="dimmed" size="sm" mt={4}>Cursor 核心功能的执行流程可视化</Text>
      </div>

      <Tabs value={activeFlow} onChange={setActiveFlow}>
        <Tabs.List>
          {data.flows.map((flow) => (
            <Tabs.Tab key={flow.id} value={flow.id}>{flow.name}</Tabs.Tab>
          ))}
        </Tabs.List>

        {data.flows.map((flow) => (
          <Tabs.Panel key={flow.id} value={flow.id} pt="md">
            <Text size="sm" c="dimmed" mb="md">{flow.description}</Text>
          </Tabs.Panel>
        ))}
      </Tabs>

      {currentFlow && (
        <div style={{ height: 500, width: '100%', border: '1px solid var(--mantine-color-dark-4)', borderRadius: 8 }}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            nodesDraggable
            nodesConnectable={false}
          >
            <Background />
            <Controls />
          </ReactFlow>
        </div>
      )}
    </Stack>
  );
}
