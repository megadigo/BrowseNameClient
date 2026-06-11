import {
  BrowseDirection,
  ResultMask,
  NodeClassMask,
  ClientSession,
  AttributeIds,
  DataTypeIds,
  NodeId,
} from "node-opcua-client";

function dataTypeName(dataTypeNodeId: NodeId): string {
  if (dataTypeNodeId.namespace === 0 && typeof dataTypeNodeId.value === "number") {
    return DataTypeIds[dataTypeNodeId.value] ?? dataTypeNodeId.toString();
  }
  return dataTypeNodeId.toString();
}

export interface OpcUaNodeInfo {
  nodeId: string;
  nodeClass: string;
  browseName: string;
  displayName: string;
  description: string;
  dataType: string;
  valueRank: number | null;
  arrayDimensions: number[] | null;
  accessLevel: number | null;
  userAccessLevel: number | null;
  minimumSamplingInterval: number | null;
  children: OpcUaNodeInfo[];
}

export async function browseTree(session: ClientSession, nodeId: string, visited = new Set<string>()): Promise<OpcUaNodeInfo[]> {
  if (visited.has(nodeId)) {
    return [];
  }
  visited.add(nodeId);

  const browseResult = await session.browse({
    nodeId,
    referenceTypeId: "HierarchicalReferences",
    includeSubtypes: true,
    browseDirection: BrowseDirection.Forward,
    resultMask: ResultMask.BrowseName | ResultMask.DisplayName | ResultMask.NodeClass,
  });

  const result: OpcUaNodeInfo[] = [];

  for (const reference of browseResult.references ?? []) {
    const isVariable = (reference.nodeClass & NodeClassMask.Variable) !== 0;
    const isMethod = (reference.nodeClass & NodeClassMask.Method) !== 0;
    const childNodeId = reference.nodeId.toString();

    let info: OpcUaNodeInfo | undefined;

    if (isVariable || isMethod) {
      const nodesToRead = [{ nodeId: childNodeId, attributeId: AttributeIds.Description }];
      if (isVariable) {
        nodesToRead.push(
          { nodeId: childNodeId, attributeId: AttributeIds.DataType },
          { nodeId: childNodeId, attributeId: AttributeIds.ValueRank },
          { nodeId: childNodeId, attributeId: AttributeIds.ArrayDimensions },
          { nodeId: childNodeId, attributeId: AttributeIds.AccessLevel },
          { nodeId: childNodeId, attributeId: AttributeIds.UserAccessLevel },
          { nodeId: childNodeId, attributeId: AttributeIds.MinimumSamplingInterval }
        );
      }

      const dataValues = await session.read(nodesToRead);

      info = {
        nodeId: childNodeId,
        nodeClass: reference.nodeClass.toString(),
        browseName: reference.browseName.toString(),
        displayName: reference.displayName.text ?? "",
        description: dataValues[0]?.value?.value?.text ?? "",
        dataType: isVariable && dataValues[1]?.value?.value ? dataTypeName(dataValues[1].value.value as NodeId) : "",
        valueRank: isVariable ? dataValues[2]?.value?.value ?? null : null,
        arrayDimensions: isVariable && dataValues[3]?.value?.value ? Array.from(dataValues[3].value.value as ArrayLike<number>) : null,
        accessLevel: isVariable ? dataValues[4]?.value?.value ?? null : null,
        userAccessLevel: isVariable ? dataValues[5]?.value?.value ?? null : null,
        minimumSamplingInterval: isVariable ? dataValues[6]?.value?.value ?? null : null,
        children: [], // for the parameters methods
      };
    }

    const children = await browseTree(session, childNodeId, visited);

    if (info) {
      info.children = children;
      result.push(info);
    } else {
      result.push(...children);
    }
  }

  return result;
}
