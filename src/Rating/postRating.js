const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");

const TTL_DURATION_DAYS = 500; // Ratings expire after 500 days

// Add input validation
const validateRating = (rating) => {
  return rating >= 1 && rating <= 5;
};

const postRating = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);

  try {
    let data = JSON.parse(event.body);
    console.log("Received data:", data);

    // Validate required fields
    if (!data?.id || !data?.rating || !data?.deviceId || !data?.date || !data?.employeeName) {
      return {
        statusCode: 400,
        headers: { 
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true 
        },
        body: JSON.stringify({ error: "Missing required fields" })
      };
    }

    // Validate rating value
    if (!validateRating(data.rating)) {
      return {
        statusCode: 400,
        headers: { 
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true 
        },
        body: JSON.stringify({ error: "Invalid rating value" })
      };
    }

    // Get company status
    const companyData = await dynamoDB.send(new GetCommand({
      TableName: process.env.COMPANY_TABLE,
      Key: { id: data.id }
    }));

    if (!companyData.Item) {
      console.log("Company not found:", data.id);
      return {
        statusCode: 401,
        headers: { 
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true 
        },
        body: JSON.stringify({ error: "Invalid company" })
      };
    }

    if (companyData.Item.status !== "active") {
      console.log("Company not active:", companyData.Item.status);
      return {
        statusCode: 403,
        headers: { 
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true 
        },
        body: JSON.stringify({ error: "Company not active" })
      };
    }

    // Get device status
    const deviceData = await dynamoDB.send(new GetCommand({
      TableName: process.env.DEVICE_TABLE,
      Key: { id: data.deviceId }
    }));

    if (!deviceData.Item) {
      console.log("Device not found:", data.deviceId);
      return {
        statusCode: 401,
        headers: { 
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true 
        },
        body: JSON.stringify({ error: "Invalid device" })
      };
    }

    if (deviceData.Item.status !== "active") {
      console.log("Device not active:", data.deviceId);
      return {
        statusCode: 403,
        headers: { 
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true 
        },
        body: JSON.stringify({ error: "Device not active" })
      };
    }

    // Create rating with TTL
    const [year, month, day] = data.date.split("-");
    const newRating = {
      id: data.id,
      rangeId: `${year}-${month}-${day}-${data.deviceId}-${new Date().toISOString()}`,
      rating: data.rating,
      comment: data.comment,
      employeeName: data.employeeName,
      deviceId: data.deviceId,
      deviceAlias: data.deviceAlias || data.deviceId,
      createdAt: data.date,
      raterName: data.raterName,
      raterPhone: data.raterPhone,
      ratingTimeMs: data.ratingTimeMs,
      product: data.product,
      ttl: Math.floor(Date.now() / 1000) + (TTL_DURATION_DAYS * 24 * 60 * 60) // TTL in seconds
    };

    await dynamoDB.send(new PutCommand({
      TableName: process.env.RATING_TABLE,
      Item: newRating
    }));

    return {
      statusCode: 201,
      headers: { 
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Credentials": true 
      },
      body: JSON.stringify(newRating)
    };

  } catch (error) {
    console.error("Error processing rating:", error);
    return {
      statusCode: 500,
      headers: { 
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Credentials": true 
      },
      body: JSON.stringify({ error: "Internal server error" })
    };
  }
};

module.exports = {
  handler: postRating,
};