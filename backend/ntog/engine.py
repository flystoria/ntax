from dataclasses import dataclass, field
from typing import Optional, Dict, List, Any
from collections import defaultdict
from datetime import datetime

NODE_TYPES = ['N_O', 'N_T', 'N_S', 'N_D', 'N_P', 'N_R']
EDGE_TYPES = ['triggers', 'computes', 'transitions', 'precedes', 
              'penalises', 'qualifies', 'requires', 'exempts']

@dataclass
class NTOGNode:
    node_id: str
    node_type: str           # Must be one of NODE_TYPES
    label: str               # Human-readable label
    attributes: Dict = field(default_factory=dict)
    # attributes can include: threshold_value, rate, penalty_rate, 
    # deadline_day, deadline_month_offset, relief_cap, sector_exclusions

@dataclass 
class NTOGEdge:
    source: str              # source node_id
    target: str              # target node_id
    edge_type: str           # Must be one of EDGE_TYPES
    t_start: Optional[datetime] = None   # temporal annotation start
    t_end: Optional[datetime] = None     # temporal annotation end
    weight: Optional[float] = None       # phi(e): penalty rate or threshold
    metadata: Dict = field(default_factory=dict)

class NTOG:
    def __init__(self):
        self.nodes: Dict[str, NTOGNode] = {}
        self.edges: List[NTOGEdge] = []
        self.adj: Dict[str, List[NTOGEdge]] = defaultdict(list)
        self.rev_adj: Dict[str, List[NTOGEdge]] = defaultdict(list)

    def add_node(self, node: NTOGNode):
        assert node.node_type in NODE_TYPES, f'Invalid node type: {node.node_type}'
        self.nodes[node.node_id] = node

    def add_edge(self, edge: NTOGEdge):
        assert edge.edge_type in EDGE_TYPES, f'Invalid edge type: {edge.edge_type}'
        assert edge.source in self.nodes, f'Source node not found: {edge.source}'
        assert edge.target in self.nodes, f'Target node not found: {edge.target}'
        self.edges.append(edge)
        self.adj[edge.source].append(edge)
        self.rev_adj[edge.target].append(edge)

    def get_nodes_by_type(self, node_type: str) -> List[NTOGNode]:
        return [n for n in self.nodes.values() if n.node_type == node_type]

    def get_edges_by_type(self, edge_type: str) -> List[NTOGEdge]:
        return [e for e in self.edges if e.edge_type == edge_type]

    def get_active_edges(self, t: datetime) -> List[NTOGEdge]:
        # Returns edges where t falls within [t_start, t_end]
        active = []
        for e in self.edges:
            if e.t_start is None and e.t_end is None:
                active.append(e)  # non-temporal edges always active
            elif e.t_start and e.t_end:                 
                if e.t_start <= t <= e.t_end:
                    active.append(e)
        return active

    def is_edge_active(self, edge: NTOGEdge, t: datetime) -> bool:
        if edge.t_start is None:
            return True
        return edge.t_start <= t <= (edge.t_end or datetime.max)

    def traverse_all_components(self):
        """Walk every weakly connected component of the graph.

        This is intentionally a validation/introspection helper. It does not
        affect rule evaluation or any of the existing adjacency structures.
        Returning edge indexes makes it possible to prove that every declared
        edge was visited, including edges in disconnected components.
        """
        visited_nodes = set()
        visited_edges = set()
        adjacency = defaultdict(list)
        for edge_index, edge in enumerate(self.edges):
            adjacency[edge.source].append((edge_index, edge.target))
            adjacency[edge.target].append((edge_index, edge.source))

        for root in self.nodes:
            if root in visited_nodes:
                continue
            stack = [root]
            while stack:
                node_id = stack.pop()
                if node_id in visited_nodes:
                    continue
                visited_nodes.add(node_id)
                for edge_index, other_node in adjacency[node_id]:
                    visited_edges.add(edge_index)
                    if other_node not in visited_nodes:
                        stack.append(other_node)

        return visited_nodes, visited_edges
