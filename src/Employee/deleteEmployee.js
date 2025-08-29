const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, DeleteCommand } = require("@aws-sdk/lib-dynamodb");

const deleteEmployee = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);

  let statusCode = 400;
  console.log(event);
  if (event["queryStringParameters"]) {
    const id = event["queryStringParameters"]["id"];
    const rangeId = event["queryStringParameters"]["rangeId"];
    if (id && rangeId) {
      const params = {
        TableName: process.env.EMPLOYEE_TABLE,
        Key: { id: id, rangeId: rangeId },
      };
      try {
        await dynamoDB.send(new DeleteCommand(params));
        statusCode = 200;
      } catch (error) {
        console.error("Error deleting employee:", error);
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
    body: JSON.stringify({ message: statusCode === 200 ? "Employee deleted successfully" : "Failed to delete employee" }),
  };
};

module.exports = {
  handler: deleteEmployee,
};
