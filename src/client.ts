import {
  OPCUAClient,
  MessageSecurityMode,
  SecurityPolicy
} from "node-opcua-client";

import { browseTree } from "./utils";

// Change this to point at your OPC UA server endpoint.
const endpointUrl = "opc.tcp://localhost:11020";

async function main() {
  const client = OPCUAClient.create({
    applicationName: "SimpleOpcuaClient",
    connectionStrategy: {
      initialDelay: 1000,
      maxRetry: 1,
    },
    securityMode: MessageSecurityMode.None,
    securityPolicy: SecurityPolicy.None,
    endpointMustExist: false,
  });

  client.on("backoff", () => console.log("retrying connection..."));

  await client.connect(endpointUrl);
  console.log(`Connected to ${endpointUrl}`);

  const session = await client.createSession();
  console.log("Session created");

  try {


    console.log("\nBrowsing address space tree...");
    const tree = await browseTree(session, "ns=1;i=1000"); // Start browsing from the Objects folder (ns=1;i=1000) Virtual Factory
    require("fs").writeFileSync("address_space_tree.json", JSON.stringify(tree, null, 2));
    console.log("\nAddress space tree saved to address_space_tree.json");
  
    
  
  } finally {
    await session.close();
    await client.disconnect();
    console.log("\nDisconnected");
  }
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
