import { useState, useEffect, useMemo } from 'react';
import { Title, Stack, Loader, Center, Group, Badge, Text } from '@mantine/core';
import { ReactFlow, Background, Controls, MiniMap, type Node, type Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import ErrorState from '../components/ErrorState';

interface ArchitectureNode {
  id: string;
  label: string;
  description: string;
  layer: string;
  type: string;
}

interface ArchitectureEdge {
  source: string;
  target: string;
  label: string;
  type: string;
}

interface ArchitectureData {
  layers: { name: string; color: string; description: string }[];
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
}

const nodeWidth = 220;
const nodeHeight = 80;

function getLayoutedElements(nodes: ArchitectureNode[], edges: ArchitectureEdge[]) {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'TB', nodesep: 60, ranksep: 80 });

  nodes.forEach((node) => {
    g.setNode(node.id, { width: nodeWidth, height: nodeHeight });
  });

  edges.forEach((edge) => {
    g.setEdge(edge.source, edge.target);
  });

  dagre.layout(g);

  const layoutedNodes: Node[] = nodes.map((node) => {
    const pos = g.node(node.id);
    return {
      id: node.id,
      position: { x: pos.x - nodeWidth / 2, y: pos.y - nodeHeight / 2 },
      data: { label: node.label, description: node.description, layer: node.layer, type: node.type },
      type: 'default',
    };
  });

  const layoutedEdges: Edge[] = edges.map((edge, i) => ({
    id: `e-${edge.source}-${edge.target}-${i}`,
    source: edge.source,
    target: edge.target,
    label: edge.label,
    animated: edge.type === 'data',
    type: 'smoothstep',
  }));

  return { nodes: layoutedNodes, edges: layoutedEdges };
}

export default function ArchitecturePage() {
  const [data, setData] = useState<ArchitectureData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/architecture');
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
    if (!data) return { nodes: [], edges: [] };
    return getLayoutedElements(data.nodes, data.edges);
  }, [data]);

  const nodeColorMap = useMemo(() => {
    if (!data) return {};
    const map: Record<string, string> = {};
    data.layers.forEach((layer) => {
      map[layer.name] = layer.color;
    });
    return map;
  }, [data]);

  const styledNodes = useMemo(() => {
    return nodes.map((node) => ({
      ...node,
      style: {
        background: nodeColorMap[(node.data as any).layer] || '#1a1b1e',
        color: '#fff',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 8,
        padding: '8px 12px',
        fontSize: 12,
        width: nodeWidth,
      },
    }));
  }, [nodes, nodeColorMap]);

  if (loading) return <Center h={400}><Loader /></Center>;
  if (error || !data) return <ErrorState onRetry={fetchData} />;

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>架构总览</Title>
        <Text c="dimmed" size="sm" mt={4}>Cursor AI 编辑器的 4 层架构体系</Text>
      </div>

      <Group gap="xs">
        {data.layers.map((layer) => (
          <Badge key={layer.name} variant="light" style={{ background: layer.color + '20', color: layer.color }}>
            {layer.name}
          </Badge>
        ))}
      </Group>

      <div style={{ height: 600, width: '100%', border: '1px solid var(--mantine-color-dark-4)', borderRadius: 8 }}>
        <ReactFlow
          nodes={styledNodes}
          edges={edges}
          fitView
          nodesDraggable
          nodesConnectable={false}
        >
          <Background />
          <Controls />
          <MiniMap />
        </ReactFlow>
      </div>
    </Stack>
  );
}
