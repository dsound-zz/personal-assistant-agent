import { env } from './config/env.js';
import { openai } from '@ai-sdk/openai';
import { generateText, stepCountIs } from 'ai';
import { getAuthorizedClient } from './config/google-auth.js';
import { weatherTool } from './tools/weather.js';
import { gmailTool } from './tools/gmail.js';
import { calendarTool } from './tools/calendar.js';


console.log('✅ Environment loaded successfully!');
console.log(`📧 Email: ${env.USER_EMAIL}`);
console.log(`🌍 City: ${env.CITY}`);
console.log(`🔑 OpenAI key: ${env.OPENAI_API_KEY.slice(0, 10)}...`);
console.log(`Weather Key: ${env.WEATHER_API_KEY}`);

async function morningBriefing() {
   console.log('\n☀️ GENERATING MORNING BRIEFING\n');

   const result = await generateText({
      model: openai('gpt-4o-mini'),
      tools: {
         getWeather: weatherTool,
         checkEmail: gmailTool,
         checkCalendar: calendarTool,
      },
      stopWhen: stepCountIs(10),  // More steps for multiple tools
      prompt: `Generate a comprehensive morning briefing for ${env.CITY}.

Include:
1. Current weather and what to wear
2. Today's calendar events with timing advice
3. Important unread emails (action items only)
4. Top 3 priorities for the day based on all this info

Be concise but actionable.`,
   });

   console.log('\n' + '='.repeat(60));
   console.log('☀️  MORNING BRIEFING');
   console.log('='.repeat(60));
   console.log(result.text);
   console.log('='.repeat(60));

   // Show what tools were used
   console.log('\n🔧 Tools Used:');
   result.steps.forEach((step, i) => {
      if (step.toolCalls && step.toolCalls.length > 0) {
         step.toolCalls.forEach(call => {
            console.log(`  - ${call.toolName}`);
         });
      }
   });
}



async function testCalendarAgent() {
   console.log('\n🤖 Testing AI Agent with Calendar Tool\n');

   const result = await generateText({
      model: openai('gpt-4o-mini'),
      tools: {
         checkCalendar: calendarTool,
      },
      stopWhen: stepCountIs(5),
      prompt: 'What do I have on my schedule today? Highlight any conflicts or back-to-back meetings.',
   });

   console.log('\n🤖 Agent Response:');
   console.log(result.text);
}

async function main() {
   console.log('🚀 Testing Google OAuth...\n');
   console.log('🧪 Testing Weather Tool\n');
   console.log('🤖 Testing AI Agent with Weather Tool\n');
   console.log('🧪 Testing Gmail Tool\n');
   console.log('🤖 Testing AI Agent with Gmail Tool\n');
   console.log('🤖 Testing AI Agent with Multiple Tools\n');
   console.log('🚀 Testing Google OAuth...\n');


   try {
      await morningBriefing();
      await testCalendarAgent();
      const authClient = await getAuthorizedClient();
      console.log('\n✅ Successfully authorized!');
      console.log('You can now access Gmail and Calendar APIs');

      console.log('\n🧪 Testing Calendar Tool\n');
      const calendarResult = await calendarTool.execute!(
         {},
         { toolCallId: 'test-calendar', messages: [], abortSignal: undefined }
      );
      console.log('\n📊 Calendar Result:');
      console.log(calendarResult);

      // === WEATHER TOOL TEST ===
      const weatherResult = await weatherTool.execute!(
         { city: env.CITY },
         { toolCallId: 'test-weather', messages: [], abortSignal: undefined }
      );
      console.log('\n📊 Weather Result:');
      console.log(weatherResult);

      // === WEATHER AI AGENT TEST ===
      const agentResult = await generateText({
         model: openai('gpt-4o-mini'),
         tools: {
            getWeather: weatherTool,
         },
         stopWhen: stepCountIs(5),
         prompt: `What's the weather like in ${env.CITY}? Give me a brief, friendly summary.`,
      });

      console.log('\n🤖 Agent Response:');
      console.log(agentResult.text);

      console.log('\n📋 Steps taken:');
      console.log(`- Tool calls: ${agentResult.steps.length - 1}`);
      console.log(`- Total tokens: ~${agentResult.usage.totalTokens}`);

      console.log('\n🧠 Agent thought process:');
      agentResult.steps.forEach((step, i) => {
         console.log(`\nStep ${i + 1}:`);
         if (step.toolCalls && step.toolCalls.length > 0) {
            step.toolCalls.forEach(call => {
               console.log(`  🔧 Called: ${call.toolName}`);
               console.log(`  📥 Args:`, call.input);
            });
         }
         if (step.toolResults && step.toolResults.length > 0) {
            step.toolResults.forEach(result => {
               console.log(`  📤 Result:`, result.output);
            });
         }
         if (step.text) {
            console.log(`  💬 Said:`, step.text);
         }
      });

      // === GMAIL TOOL TEST ===
      const googleResults = await gmailTool.execute!(
         { maxResults: 3 },
         { toolCallId: 'test-gmail', messages: [], abortSignal: undefined }
      );
      console.log('\n📊 Gmail Result:');
      console.log(googleResults);

      // === GMAIL AI AGENT TEST ===
      const gmailAIResult = await generateText({
         model: openai('gpt-4o-mini'),
         tools: {
            checkEmail: gmailTool,
         },
         stopWhen: stepCountIs(5),
         prompt: 'Check my email. If there are any urgent messages (but avoid marketing type emails), tell me. Otherwise, just give me the weather.',
      });

      console.log('\n🤖 Gmail Agent Response:');
      console.log(gmailAIResult.text);

      console.log('\n📋 Tool Usage:');
      console.log(`- Steps: ${gmailAIResult.steps.length}`);

      const result = await generateText({
         model: openai('gpt-4o-mini'),
         tools: {
            checkEmail: gmailTool,
            getWeather: weatherTool,
         },
         stopWhen: stepCountIs(10),  // More steps since we have multiple tools
         prompt: `Give me a morning briefing for ${env.CITY}. 
    Include:
    - Current weather
    - My unread emails (summarize what's important)
    - Any recommendations for the day based on this info`,
      });

      console.log('\n🤖 Morning Briefing:');
      console.log(result.text);

      console.log('\n\n📊 Behind the scenes:');
      result.steps.forEach((step, i) => {
         if (step.toolCalls && step.toolCalls.length > 0) {
            step.toolCalls.forEach(call => {
               console.log(`Step ${i + 1}: Called ${call.toolName}`);
            });
         }
      });



   } catch (error) {
      console.error('❌ Error:', error);
   }
}

main();