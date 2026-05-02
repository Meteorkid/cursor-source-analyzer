import { useState, useEffect, useMemo } from 'react';
import { Title, Text, Stack, Loader, Center, Grid, Card, Badge, Group, List, ThemeIcon, Tabs } from '@mantine/core';
import { IconCheck, IconBinaryTree, IconVectorBezier } from '@tabler/icons-react';
import { ReactFlow, Background, Controls, type Node, type Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import ErrorState from '../components/ErrorState';

interface IndexingComponent {
  id: string;
  name: string;
  description: string;
  technology: string;
  source: string;
  confidence: string;
  details: string[];
}

interface PipelineStep {
  id: string;
  label: string;
  description: string;
}

interface IndexingData {
  components: IndexingComponent[];
  pipeline: { steps: PipelineStep[]; connections: { source: string; target: string; label: string }[] };
}

const nodeWidth = 170;
const nodeHeight = 55;

export default function IndexingPage() {
  const [data, setData] = useState<IndexingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/indexing');
      const json = await res.json();
      setData(json);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const { nodes, edges } = useMemo(() => {
    if (!data?.pipeline) return { nodes: [], edges: [] };
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: 'LR', nodesep: 40, ranksep: 60 });

    data.pipeline.steps.forEach((step) => {
      g.setNode(step.id, { width: nodeWidth, height: nodeHeight });
    });
    data.pipeline.connections.forEach((conn) => {
      g.setEdge(conn.source, conn.target);
    });
    dagre.layout(g);

    const n: Node[] = data.pipeline.steps.map((step) => {
      const pos = g.node(step.id);
      return {
        id: step.id,
        position: { x: pos.x - nodeWidth / 2, y: pos.y - nodeHeight / 2 },
        data: { label: step.label },
        type: 'default',
        style: {
          background: '#1a1b1e',
          color: '#fff',
          border: '1px solid rgba(255,255,255,0.15)',
          borderRadius: 8,
          fontSize: 11,
          width: nodeWidth,
        },
      };
    });

    const e: Edge[] = data.pipeline.connections.map((conn, i) => ({
      id: `e-${conn.source}-${conn.target}-${i}`,
      source: conn.source,
      target: conn.target,
      label: conn.label,
      type: 'smoothstep',
      animated: true,
    }));

    return { nodes: n, edges: e };
  }, [data]);

  if (loading) return <Center h={400}><Loader /></Center>;
  if (error || !data) return <ErrorState onRetry={fetchData} />;

  return (
    <Stack gap="xl">
      <div>
        <Title order={2}>代码库索引</Title>
        <Text c="dimmed" size="sm" mt={4}>Cursor 独有的 Merkle 树 + tree-sitter + 嵌入管线架构</Text>
      </div>

      <Grid>
        {data.components.map((comp) => (
          <Grid.Col key={comp.id} span={{ base: 12, md: 6 }}>
            <Card withBorder p="md" h="100%">
              <Group justify="space-between" mb="xs">
                <Text fw={600}>{comp.name}</Text>
                <Group gap={4}>
                  <Badge size="xs" color={comp.confidence === 'confirmed' ? 'green' : 'yellow'}>{comp.confidence}</Badge>
                  <Badge size="xs" variant="outline">{comp.source}</Badge>
                </Group>
              </Group>
              <Text size="sm" c="dimmed" mb="sm">{comp.description}</Text>
              <Badge size="xs" mb="sm">{comp.technology}</Badge>
              <List spacing="xs" size="sm">
                {comp.details.map((d, i) => (
                  <List.Item key={i} icon={<ThemeIcon variant="light" size="xs"><IconCheck size={12} /></ThemeIcon>}>
                    <Text size="xs">{d}</Text>
                  </List.Item>
                ))}
              </List>
            </Card>
          </Grid.Col>
        ))}
      </Grid>

      <div>
        <Title order={4} mb="md">嵌入管线流程</Title>
        <div style={{ height: 350, width: '100%', border: '1px solid var(--mantine-color-dark-4)', borderRadius: 8 }}>
          <ReactFlow nodes={nodes} edges={edges} fitView nodesDraggable nodesConnectable={false}>
            <Background />
            <Controls />
          </ReactFlow>
        </div>
      </div>
    </Stack>
  );
}
