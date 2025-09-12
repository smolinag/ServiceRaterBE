const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");

const updateDevice = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);

  let statusCode = 400;
  let updatedDevice = {};
  let data = JSON.parse(event.body);
  console.log("Received data:", data);

  if (data && data.id) {
    //Get Device to update
    let deviceToUpdate = null;
    let params = {
      TableName: process.env.DEVICE_TABLE,
      Key: { id: data.id },
    };
    try {
      const result = await dynamoDB.send(new GetCommand(params));      
      if (!result.Item) {
        statusCode = 404;
        console.error(`Device with id ${data.id} not found`);
      } else {
        deviceToUpdate = result.Item;
        console.log("Device to update:", deviceToUpdate);
      }
    } catch (error) {
      console.error("Error fetching Device:", error);
      statusCode = 500;
    }

    if (deviceToUpdate) {
      deviceToUpdate.status = data.status;
      deviceToUpdate.updatedAt = new Date().toISOString();
      deviceToUpdate.updatedFromDeviceId = data.updatedFromDeviceId;
      deviceToUpdate.updatedFromDeviceAlias = data.updatedFromDeviceAlias || data.updatedFromDeviceId;
      const params = {
        TableName: process.env.DEVICE_TABLE,
        Item: deviceToUpdate,
      };
      console.log("Update request params:", params);
      try {
        await dynamoDB.send(new PutCommand(params));
        statusCode = 200;
        updatedDevice = deviceToUpdate;
        console.log("Updated Device:", updatedDevice);
      } catch (error) {
        console.error("Error updating Device:", error);
        statusCode = 500;
      }
    }
  }
  return {
    statusCode,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true,
    },
    body: JSON.stringify(updatedDevice),
  };
};

module.exports = {
  handler: updateDevice,
};
